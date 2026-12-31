import { describe, expect, it } from "vitest";
import type { AudioClock } from "../audio/AudioClock";
import type { Synth } from "../audio/Synth";
import { WaitModeEngine } from "../engine/waitMode";
import { extractWaitPassage } from "../engine/waitPassage";
import { encodeMidi } from "../import/encodeMidi";
import { openImport } from "../import/session";
import { InputHub } from "../input/InputHub";
import { parsePrefs } from "../profiles/prefs";
import { ScoreLoop } from "../score/ScoreLoop";
import { songToScore } from "../song/toScore";
import type { PieceId, Score } from "../types/score";
import { HitJudge } from "./HitJudge";
import { scoreWithoutHiddenGhosts } from "./ghostPolicy";

function makeClock(nowSec: number): AudioClock {
  return {
    beatsPerBar: 4,
    hitSound: false,
    playing: true,
    paused: false,
    playbackRate: 1,
    silentBeforeBeat: null,
    beatDuration: () => 0.5,
    timeForBeat: (beat: number) => beat * 0.5,
    effectiveNow: () => nowSec,
    effectiveBeat: () => nowSec / 0.5,
    now: () => nowSec,
    ctx: null,
  } as unknown as AudioClock;
}

function makeScore(notes: Score["notes"]): Score {
  return {
    version: 1,
    title: "Dynamics",
    bpm: 120,
    timeSignature: [4, 4],
    audio: { drums: null, backing: null },
    sections: [{ id: "a", name: "A", startBar: 0, barCount: 2, kind: "groove" }],
    notes,
  };
}

function setupJudge(
  difficulty: HitJudge["difficulty"],
  notes: Score["notes"],
  nowSec: number,
  ghostNotes: HitJudge["ghostNotes"] = "auto",
) {
  const clock = makeClock(nowSec);
  const loop = new ScoreLoop(clock, {} as Synth);
  loop.load(makeScore(notes), true);
  loop.ensureFuture(0);
  const judge = new HitJudge(clock, { hit() {}, padHit() {} } as unknown as Synth, loop);
  judge.difficulty = difficulty;
  judge.ghostNotes = ghostNotes;
  judge.minVelocity = 10;
  judge.ghostMinVelocity = 2;
  return { clock, loop, judge };
}

function midiChart(opts: { enableOnDrums?: boolean; enableOnTrack0?: boolean }) {
  return encodeMidi({
    ppq: 480,
    tempos: [{ tick: 0, bpm: 120 }],
    texts: opts.enableOnTrack0 ? [{ tick: 0, text: "[ENABLE_CHART_DYNAMICS]" }] : undefined,
    tracks: [
      { name: "TEMPO", notes: [] },
      {
        name: "PART DRUMS",
        texts: opts.enableOnDrums ? [{ tick: 0, text: "ENABLE_CHART_DYNAMICS" }] : undefined,
        notes: [
          { tick: 0, durationTicks: 120, note: 97, velocity: 1, channel: 9 },
          { tick: 480, durationTicks: 120, note: 97, velocity: 127, channel: 9 },
          { tick: 960, durationTicks: 120, note: 97, velocity: 96, channel: 9 },
        ],
      },
    ],
  });
}

const DYNAMICS_CHART = `[Song]
{
  Name = "Dynamics"
  Artist = "Fixture"
  Offset = 0
  Resolution = 192
}
[SyncTrack]
{
  0 = B 120000
  0 = TS 4
}
[ExpertDrums]
{
  0 = N 1 0
  0 = N 34 0
  192 = N 2 0
  192 = N 41 0
  192 = N 66 0
  384 = N 4 0
  384 = N 37 0
}
`;

describe("chart dynamics import", () => {
  it("maps MIDI velocity 1/127 to ghost/accent only when ENABLE_CHART_DYNAMICS is present, including on PART DRUMS", () => {
    const enabledSession = openImport([{ name: "notes.mid", data: midiChart({ enableOnDrums: true }) }]);
    const enabled = enabledSession.build(enabledSession.defaultTrack, "expert");
    expect(enabled.song.notes.find((n) => n.tick === 0)?.flags?.ghost).toBe(true);
    expect(enabled.song.notes.find((n) => n.tick === 480)?.flags?.accent).toBe(true);
    expect(enabled.song.notes.find((n) => n.tick === 960)?.flags?.ghost).toBeUndefined();
    expect(enabled.song.notes.find((n) => n.tick === 960)?.flags?.accent).toBeUndefined();
    expect(enabled.song.source?.hasDynamics).toBe(true);
    const score = songToScore(enabled.song);
    expect(score.notes.map((n) => n.dynamic ?? "normal")).toEqual(["ghost", "accent", "normal"]);
  });

  it("ignores MIDI velocity when ENABLE_CHART_DYNAMICS is absent", () => {
    const plainSession = openImport([{ name: "notes.mid", data: midiChart({}) }]);
    const plain = plainSession.build(plainSession.defaultTrack, "expert");
    expect(plain.song.notes.every((note) => !note.flags?.ghost && !note.flags?.accent)).toBe(true);
    expect(plain.song.source?.hasDynamics).toBe(false);
    expect(songToScore(plain.song).notes.every((note) => note.dynamic == null)).toBe(true);
  });

  it("reads .chart accent 34-38 and ghost 40-44 markers on the same tick, including cymbal markers 66-68", () => {
    const built = openImport([{ name: "notes.chart", data: new TextEncoder().encode(DYNAMICS_CHART) }]).build(0, "expert");
    const snare = built.song.notes.find((n) => n.tick === 0 && n.lane === "snare");
    const hat = built.song.notes.find((n) => n.tick === 192 && n.lane === "hihat");
    const green = built.song.notes.find((n) => n.tick === 384);
    expect(snare?.flags?.accent).toBe(true);
    expect(hat?.flags?.ghost).toBe(true);
    expect(hat?.flags?.cymbal).toBe(true);
    expect(green?.flags?.accent).toBe(true);
    expect(built.song.source?.hasDynamics).toBe(true);
  });
});

describe("ghost-note judgment policy", () => {
  const notes: Score["notes"] = [
    { bar: 0, t: 1, piece: "snare", vel: 40, dynamic: "ghost" },
    { bar: 0, t: 2, piece: "snare", vel: 100 },
  ];

  it("optional missed ghosts do not miss, break combo, or lower accuracy on mamae/ninguem, but count on baqueta/estepario", () => {
    for (const difficulty of ["mamae", "ninguem"] as const) {
      const late = setupJudge(difficulty, notes, 0.75);
      late.judge.scanMisses();
      expect(late.judge.miss).toBe(0);
      expect(late.judge.accuracy()).toBe(100);
      expect(late.loop.active.find((n) => n.dynamic === "ghost")?.ignored).toBe(true);
    }
    for (const difficulty of ["baqueta", "estepario"] as const) {
      const late = setupJudge(difficulty, notes, 0.75);
      late.judge.scanMisses();
      expect(late.judge.miss).toBe(1);
      expect(late.judge.accuracy()).toBeLessThan(100);
    }
  });

  it("hitting an optional ghost adds bonus score without changing required-note accuracy totals", () => {
    const { judge } = setupJudge("mamae", notes, 0.5);
    judge.registerInput("snare", 100);
    expect(judge.score).toBeGreaterThan(0);
    expect(judge.perfect + judge.good + judge.poor + judge.miss).toBe(0);
    expect(judge.accuracy()).toBe(100);
  });

  it("toggle overrides the level default, hide removes ghosts, and the preference persists per profile", () => {
    const required = setupJudge("mamae", notes, 0.75, "required");
    required.judge.scanMisses();
    expect(required.judge.miss).toBe(1);

    const optional = setupJudge("estepario", notes, 0.75, "optional");
    optional.judge.scanMisses();
    expect(optional.judge.miss).toBe(0);

    const hidden = scoreWithoutHiddenGhosts(makeScore(notes), "hide");
    expect(hidden.notes.some((note) => note.dynamic === "ghost")).toBe(false);
    expect(hidden.notes).toHaveLength(1);

    expect(parsePrefs({}, "adult").ghostNotes).toBe("auto");
    expect(parsePrefs({ ghostNotes: "hide" }, "adult").ghostNotes).toBe("hide");
    expect(parsePrefs({ ghostNotes: "optional" }, "kid").ghostNotes).toBe("optional");
  });

  it("Junto does not wait for an ignored optional ghost, and hitting it is accepted", () => {
    const passage = extractWaitPassage({
      title: "Ghost wait",
      score: makeScore([
        { bar: 0, t: 0, piece: "kick", vel: 100 },
        { bar: 0, t: 1, piece: "snare", vel: 40, dynamic: "ghost" },
      ]),
      startBar: 0,
      endBar: 0,
    });
    const wait = new WaitModeEngine(passage, {
      chordMode: "together",
      hitWindowPreset: "adult",
      judgeDifficulty: "mamae",
      ghostNotes: "auto",
      startMode: "immediate",
    });
    wait.play(10);
    wait.advance(10.02);
    wait.registerHit("kick", 100, 10.02);
    wait.advance(10.7);
    expect(wait.status).toBe("playing");

    const hitWait = new WaitModeEngine(passage, {
      chordMode: "together",
      hitWindowPreset: "adult",
      judgeDifficulty: "mamae",
      ghostNotes: "auto",
    });
    hitWait.play(10);
    hitWait.advance(10.02);
    hitWait.registerHit("kick", 100, 10.02);
    hitWait.advance(10.5);
    const ghostHit = hitWait.registerHit("snare", 100, 10.5);
    expect(ghostHit.accepted).toBe(true);
    expect(ghostHit.judgment).toBe("perfect");
  });
});

describe("contextual MIDI velocity gate", () => {
  it("accepts a weak strike on an expected ghost, ignores it as noise otherwise, and keeps crosstalk blocked", () => {
    const notes: Score["notes"] = [
      { bar: 0, t: 0, piece: "snare", vel: 40, dynamic: "ghost" },
      { bar: 0, t: 2, piece: "kick", vel: 100 },
    ];
    const ghost = setupJudge("baqueta", notes, 0.01);
    ghost.judge.registerInput("snare", 6, "midi");
    expect(ghost.judge.perfect + ghost.judge.good + ghost.judge.poor).toBe(1);
    expect(ghost.loop.active.find((n) => n.piece === "snare")?.hitVelocity).toBe(6);

    const noise = setupJudge("estepario", notes, 1.0);
    noise.judge.registerInput("snare", 6, "midi");
    expect(noise.judge.extraHits).toBe(0);
    expect(noise.judge.miss).toBe(0);

    const clock = makeClock(0.01);
    const loop = new ScoreLoop(clock, {} as Synth);
    loop.load(makeScore(notes), true);
    loop.ensureFuture(0);
    const judge = new HitJudge(clock, { hit() {}, padHit() {} } as unknown as Synth, loop);
    judge.difficulty = "baqueta";
    judge.minVelocity = 10;
    judge.ghostMinVelocity = 2;
    const hub = new InputHub(clock, judge);
    hub.setMinVelocity(10);
    hub.setGhostMinVelocity(2);
    hub.setDebounceMs(0);
    hub.setCrosstalkFilter(true);
    const send = (note: number, velocity: number) => {
      (hub as unknown as { _onMidi: (ev: MIDIMessageEvent) => void })._onMidi({
        data: new Uint8Array([0x99, note, velocity]),
      } as MIDIMessageEvent);
    };
    send(36, 110);
    send(38, 6);
    expect(loop.active.find((n) => n.piece === "snare")?.hit).not.toBe(true);
  });
});

describe("charts without dynamics stay unchanged", () => {
  it("keeps unmarked notes free of a dynamic field and judges them as before", () => {
    const score = makeScore([
      { bar: 0, t: 0, piece: "kick" as PieceId, vel: 100 },
      { bar: 0, t: 1, piece: "snare" as PieceId, vel: 100 },
    ]);
    expect(score.notes.every((note) => note.dynamic == null)).toBe(true);
    const { judge } = setupJudge("baqueta", score.notes, 0.01);
    judge.registerInput("kick", 100);
    expect(judge.perfect).toBe(1);
    const late = setupJudge("baqueta", score.notes, 0.7);
    late.judge.scanMisses();
    expect(late.judge.miss).toBe(1);
  });
});
