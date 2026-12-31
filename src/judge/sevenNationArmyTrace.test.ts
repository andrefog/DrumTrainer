import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioClock } from "../audio/AudioClock";
import { Synth } from "../audio/Synth";
import { hitTrace } from "../debug/hitTrace";
import { songShouldFinish } from "../engine/sessionWatch";
import { WaitModeEngine } from "../engine/waitMode";
import type { WaitPassage } from "../engine/waitPassage";
import { effectiveMinVelocityForPiece, InputHub } from "../input/InputHub";
import { ScoreLoop } from "../score/ScoreLoop";
import type { Score } from "../types/score";
import { HitJudge } from "./HitJudge";
import { getHitWindows } from "./hitWindows";

function setupLiveMidiPipeline(score: Score, opts?: { playbackRate?: number }) {
  let fakeAcNow = 10.0;
  let fakeWallMs = 10_000;

  const clock = new AudioClock();
  clock.bpm = score.bpm; // 120 BPM => 0.5s per beat
  clock.beatsPerBar = score.timeSignature[0] || 4;
  clock.ctx = {
    get currentTime() {
      return fakeAcNow;
    },
    state: "running",
  } as unknown as AudioContext;
  clock.now = () => fakeAcNow;

  const synth = new Synth(clock);
  vi.spyOn(synth, "hit").mockImplementation(() => true);
  vi.spyOn(synth, "padHit").mockImplementation(() => true);
  vi.spyOn(synth, "guideHit").mockImplementation(() => true);

  const loop = new ScoreLoop(clock, synth);
  loop.load(score, true);
  const judge = new HitJudge(clock, synth, loop);
  judge.difficulty = "baqueta";
  const hub = new InputHub(clock, judge);

  const perfSpy = vi.spyOn(performance, "now").mockImplementation(() => fakeWallMs);

  // Park transport so beat 0 lands at AudioContext time 10.000s
  clock.playbackRate = opts?.playbackRate ?? 1;
  clock.pausedBeats = 0;
  clock.origin = 10.0;
  clock.playing = true;
  clock.paused = false;
  loop.ensureFuture(0);

  const sendMidi = (note: number, velocity: number) => {
    (hub as unknown as { _onMidi: (ev: MIDIMessageEvent) => void })._onMidi({
      data: new Uint8Array([0x90, note, velocity]),
      timeStamp: fakeWallMs,
    } as unknown as MIDIMessageEvent);
  };

  return {
    clock,
    loop,
    judge,
    hub,
    setTime(acSec: number, wallMs: number) {
      fakeAcNow = acSec;
      fakeWallMs = wallMs;
    },
    sendMidi,
    restore() {
      perfSpy.mockRestore();
    },
  };
}

describe("Seven Nation Army trace regression suite", () => {
  afterEach(() => {
    hitTrace.setEnabled(false);
    hitTrace.clear();
    vi.restoreAllMocks();
  });

  it("blocks kick pre-trigger (vel 16 at -130 ms) via kick minVelocity (24) and judges the real kick (vel 115 at 0 ms) as perfect", () => {
    const score: Score = {
      version: 1,
      title: "Seven Nation Army — Kick Pre-Trigger Test",
      bpm: 120,
      timeSignature: [4, 4],
      audio: { drums: null, backing: null },
      sections: [{ id: "s1", name: "Intro", startBar: 0, barCount: 2, kind: "groove" }],
      notes: [
        { bar: 0, t: 0, piece: "kick", vel: 110 },
        { bar: 0, t: 2, piece: "snare", vel: 80 },
      ],
    };

    const env = setupLiveMidiPipeline(score);
    try {
      // Default global minVelocity = 4, per-piece default = { kick: 24 }
      expect(effectiveMinVelocityForPiece("kick", env.hub.minVelocity, env.hub.minVelocityByPiece)).toBe(24);
      expect(effectiveMinVelocityForPiece("snare", env.hub.minVelocity, env.hub.minVelocityByPiece)).toBe(4);

      hitTrace.clear();
      hitTrace.setRecordOnlyWhilePlaying(false);
      hitTrace.start();

      // 1. Mechanical kick pedal pre-trigger: velocity 16 at -130 ms (t = 9.870s)
      env.setTime(9.87, 9870);
      env.sendMidi(36, 16);

      // Must be blocked BEFORE judge, leaving the expected kick note intact and unhit!
      expect(env.judge.perfect).toBe(0);
      expect(env.judge.good).toBe(0);
      expect(env.judge.poor).toBe(0);
      expect(env.judge.miss).toBe(0);
      expect(env.judge.combo).toBe(0);

      // 2. Real kick strike: velocity 115 at 0 ms (t = 10.000s)
      env.setTime(10.0, 10_000);
      env.sendMidi(36, 115);

      expect(env.judge.perfect).toBe(1);
      expect(env.judge.poor).toBe(0);
      expect(env.judge.miss).toBe(0);
      expect(env.judge.combo).toBe(1);

      // 3. Verify snare ghost note (velocity 12 at beat 2 = 11.000s) STILL passes (uses global minVelocity 4)
      env.setTime(11.0, 11_000);
      env.sendMidi(38, 12);
      expect(env.judge.perfect).toBe(2);

      // 4. Verify hitTrace recorded the blocked pre-trigger with effective threshold 24
      const events = hitTrace.getEvents();
      expect(events.length).toBeGreaterThanOrEqual(2);
      const first = events[0];
      expect(first?.type).toBe("INPUT");
      if (first?.type === "INPUT") {
        expect(first.mappedPiece).toBe("kick");
        expect(first.velocity).toBe(16);
        expect(first.stageBlocked).toBeNull();
        expect(first.verdict).toBe("no_match");
        expect(first.rejectReason).toBe("below_min_velocity");
      }
      const second = events[1];
      expect(second?.type).toBe("INPUT");
      if (second?.type === "INPUT") {
        expect(second.mappedPiece).toBe("kick");
        expect(second.velocity).toBe(115);
        expect(second.stageBlocked).toBeNull();
        expect(second.verdict).toBe("perfect");
      }
    } finally {
      env.restore();
    }
  });

  it("matches kick + hihat_closed chord at -185 ms as poor in Adult normal (200 ms) and rejects it in strict (135 ms)", () => {
    const score: Score = {
      version: 1,
      title: "Seven Nation Army — Early Chord Test",
      bpm: 120,
      timeSignature: [4, 4],
      audio: { drums: null, backing: null },
      sections: [{ id: "s1", name: "Verse", startBar: 0, barCount: 2, kind: "groove" }],
      notes: [
        { bar: 0, t: 0, piece: "kick", vel: 110 },
        { bar: 0, t: 0, piece: "hihat_closed", vel: 100 },
      ],
    };

    // --- Profile Adulto / Normal (45 / 100 / 200 ms) ---
    const normalEnv = setupLiveMidiPipeline(score);
    try {
      normalEnv.judge.windowPreset = "normal";
      normalEnv.setTime(9.815, 9815); // -185 ms before beat 0 (10.000s)
      normalEnv.sendMidi(36, 110); // kick
      normalEnv.sendMidi(42, 95); // hihat_closed

      expect(normalEnv.judge.poor).toBe(2);
      expect(normalEnv.judge.perfect).toBe(0);
      expect(normalEnv.judge.good).toBe(0);
      expect(normalEnv.judge.miss).toBe(0);
      expect(normalEnv.judge.combo).toBe(2);
      expect(normalEnv.loop.active.filter((n) => n.beat === 0).every((n) => n.hit && n.judgment === "poor")).toBe(true);
    } finally {
      normalEnv.restore();
    }

    // --- Slowed playbackRate = 0.5x still matches -185 ms real-time in Normal ---
    const slowedEnv = setupLiveMidiPipeline(score, { playbackRate: 0.5 });
    try {
      slowedEnv.judge.windowPreset = "normal";
      slowedEnv.setTime(9.815, 9815); // -185 ms real-time before beat 0
      slowedEnv.sendMidi(36, 110);
      slowedEnv.sendMidi(42, 95);

      expect(slowedEnv.judge.poor).toBe(2);
      expect(slowedEnv.judge.combo).toBe(2);
    } finally {
      slowedEnv.restore();
    }

    // --- Strict (30 / 70 / 135 ms): -185 ms must be rejected ---
    const strictEnv = setupLiveMidiPipeline(score);
    try {
      strictEnv.judge.windowPreset = "strict";
      strictEnv.setTime(9.815, 9815); // -185 ms (outside ±135 ms strict window)
      strictEnv.sendMidi(36, 110);
      strictEnv.sendMidi(42, 95);

      expect(strictEnv.judge.poor).toBe(0);
      expect(strictEnv.judge.good).toBe(0);
      expect(strictEnv.judge.perfect).toBe(0);
      expect(strictEnv.judge.combo).toBe(0);
      expect(strictEnv.loop.active.filter((n) => n.beat === 0).every((n) => !n.hit)).toBe(true);
    } finally {
      strictEnv.restore();
    }
  });

  it("propagates timingTolerance (relaxed / normal / strict) consistently to WaitModeEngine and songShouldFinish", () => {
    const passage: WaitPassage = {
      title: "Chord Tolerance",
      bpm: 120,
      beatsPerBar: 4,
      beatUnit: 4,
      sourceStartBar: 0,
      sourceEndBar: 0,
      barCount: 1,
      notes: [
        { bar: 0, beatInBar: 2, absBeat: 2, piece: "kick", vel: 110 },
        { bar: 0, beatInBar: 2, absBeat: 2, piece: "hihat_closed", vel: 100 },
      ],
    };

    // Beat 2 at 120 BPM = 1.000s; -185 ms = 0.815s
    const waitNormal = new WaitModeEngine(passage, {
      chordMode: "free",
      hitWindowPreset: "normal",
    });
    waitNormal.play(0);
    waitNormal.advance(0.815);
    const firstPiece = waitNormal.registerHit("kick", 110, 0.815);
    expect(firstPiece.accepted).toBe(true);
    expect(firstPiece.completedStep).toBe(false);
    const secondPiece = waitNormal.registerHit("hihat_closed", 100, 0.815);
    expect(secondPiece.accepted).toBe(true);
    expect(secondPiece.completedStep).toBe(true);
    expect(secondPiece.judgment).toBe("poor");

    const waitStrict = new WaitModeEngine(passage, {
      chordMode: "free",
      hitWindowPreset: "strict",
    });
    waitStrict.play(0);
    waitStrict.advance(0.815);
    const strictKick = waitStrict.registerHit("kick", 110, 0.815);
    expect(strictKick.matchedStepId).toBeNull();
    expect(strictKick.completedStep).toBe(false);
    expect(strictKick.judgment).toBeNull();

    // sessionWatch respects active graceSec = poorMs / 1000
    const relaxedGrace = getHitWindows("relaxed").poorMs / 1000; // 0.23s
    expect(
      songShouldFinish({
        finished: false,
        counting: false,
        locked: false,
        once: true,
        loopOn: false,
        playing: true,
        now: 10.2,
        endAt: 10.0,
        graceSec: relaxedGrace,
      }),
    ).toBe(false);
    expect(
      songShouldFinish({
        finished: false,
        counting: false,
        locked: false,
        once: true,
        loopOn: false,
        playing: true,
        now: 10.23,
        endAt: 10.0,
        graceSec: relaxedGrace,
      }),
    ).toBe(true);
  });
});
