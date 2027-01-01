import { describe, expect, it } from "vitest";
import { AudioClock } from "../audio/AudioClock";
import { Synth } from "../audio/Synth";
import { buildHudSnapshot } from "../engine/hudSnapshot";
import { ProgressStore } from "../learn/progress";
import { MemoryStorage } from "../learn/storage";
import { ScoreLoop } from "../score/ScoreLoop";
import type { Score } from "../types/score";
import { bestRunKey } from "./bestRun";
import { HitJudge } from "./HitJudge";
import { Scoreboard } from "./scoring";
import { evaluateSessionValidity, hasMinimumEngagement } from "./sessionValidity";

describe("Session validity, AFK zero-hit guard, timing delta isolation, and minimum engagement", () => {
  it("1. treats a 0-hit / N-miss AFK run as playback only: zero achievements, untouched bestRuns/streak/playTime, null averageMs, and 'sem batidas'", () => {
    const board = new Scoreboard();
    for (let i = 0; i < 40; i++) {
      board.markMiss("snare");
    }
    const summary = board.summary();

    // Timing delta & tendency must NEVER be polluted by automatic misses
    expect(board.averageMs()).toBeNull();
    expect(summary.averageMs).toBeNull();
    expect(summary.tendency).toBe("sem batidas");
    expect(summary.tendency).not.toBe("no tempo");

    const validity = evaluateSessionValidity(summary);
    expect(validity.isValidPlay).toBe(false);
    expect(validity.hasMinimumEngagement).toBe(false);
    expect(validity.totalHits).toBe(0);
    expect(validity.totalNotes).toBe(40);

    // HitJudge automatic scanMisses() must NEVER set lastMs (e.g. +205ms) and HUD shows "Δ —"
    const clock = new AudioClock();
    const synth = new Synth(clock);
    const loop = new ScoreLoop(clock, synth);
    const judge = new HitJudge(clock, synth, loop);
    const miniScore: Score = {
      version: 1,
      title: "AFK Test",
      bpm: 120,
      timeSignature: [4, 4],
      audio: { drums: null, backing: null },
      sections: [{ id: "s1", name: "Main", startBar: 0, barCount: 1, kind: "groove" }],
      notes: [{ bar: 0, t: 0, piece: "snare", vel: 100 }],
    };
    loop.load(miniScore);
    loop.active.push({
      id: 1,
      piece: "snare",
      absBar: 0,
      t: 0,
      beat: 0,
      vel: 100,
      hit: false,
      missed: false,
      judgment: null,
    });
    // Simulate clock running 0.25s past beat 0 (250ms overdue > 200ms poorMs)
    clock.playing = true;
    clock.paused = false;
    clock.effectiveNow = () => 0.25;
    clock.timeForBeat = (b) => b * 0.5;
    judge.scanMisses();

    expect(judge.miss).toBe(1);
    expect(judge.lastMs).toBeNull();
    const hud = buildHudSnapshot({
      judge,
      notesFor: () => [],
      learnPiece: null,
      playing: true,
      sectionLabel: "Main",
      nextSection: { next: "", current: "Main", barsLeft: 1 },
      midiMonitor: "",
      midiDevices: [],
      midiSelectedId: "",
      midiStatus: "disconnected",
      midiHitNonce: 0,
      midiHitText: "",
      lastMidiEvent: null,
      flashPiece: null,
      countIn: null,
      speed: 1,
      positionSec: 0.25,
      durationSec: 2,
      loopA: null,
      loopB: null,
      loopOn: false,
      summary: null,
      summarySeq: 0,
    });
    expect(hud.msText).toBe("Δ —");
    expect(hud.timingLabel).toBe("Sem batidas");

    // ProgressStore at 22:45 (late night) with 0% accuracy (< 40%):
    // must NOT save bestRun, must NOT unlock night_owl or never_give_up, must NOT touch streak / sessions / play time!
    const store = new ProgressStore({
      storage: new MemoryStorage(),
      now: () => new Date(2026, 4, 15, 22, 45, 0),
    });
    const created = store.create("AFK Player", { experienceMode: "adult" });
    if (!created.ok) throw new Error("Failed to create profile");
    const pid = created.player.id;

    const key = bestRunKey({ songId: "song-afk", experienceMode: "adult", judgeDifficulty: "baqueta" });
    const comparison = store.recordBestRun(pid, key, summary, { eligibleForRecord: true });
    expect(comparison.status).toBe("no-hits");
    expect(comparison.didSave).toBe(false);
    expect(store.getBestRun(pid, key)).toBeNull();

    for (const kind of ["song", "drill", "lesson"] as const) {
      const flushed = store.flushSessionStats(pid, {
        kind,
        summary,
        playTimeSec: 180,
        completed: true,
        songId: "song-afk",
      });
      expect(flushed?.newlyUnlocked).toEqual([]);
    }

    const active = store.active()!;
    expect(active.bestRuns).toEqual({});
    expect(active.practiceDays).toEqual([]);
    expect(active.stats.streakDays).toBe(0);
    expect(active.stats.totalSessions).toBe(0);
    expect(active.stats.totalPlayTimeSec).toBe(0);
    expect(active.stats.lateNightCount).toBe(0);
    expect(active.stats.neverGiveUpCount).toBe(0);
    expect(Object.keys(active.unlockedAchievements)).toEqual([]);
  });

  it("2. blocks completion/late-night/persistence achievements when only 1 hit is played in a 500-note song", () => {
    const oneHitSummary = {
      score: 100,
      accuracy: 0,
      perfect: 1,
      good: 0,
      poor: 0,
      miss: 499,
      maxCombo: 1,
      averageMs: 5,
      tendency: "no tempo" as const,
      jitterMs: 0,
    };

    const validity = evaluateSessionValidity(oneHitSummary);
    expect(validity.minEngagementHits).toBe(10);
    expect(validity.isValidPlay).toBe(true);
    expect(validity.hasMinimumEngagement).toBe(false);
    expect(hasMinimumEngagement(oneHitSummary)).toBe(false);

    // Short 8-note song only requires ceil(8 * 0.1) = 1 hit
    expect(
      evaluateSessionValidity({ perfect: 1, good: 0, poor: 0, miss: 7 }).minEngagementHits,
    ).toBe(1);
    expect(hasMinimumEngagement({ perfect: 1, good: 0, poor: 0, miss: 7 })).toBe(true);

    const store = new ProgressStore({
      storage: new MemoryStorage(),
      now: () => new Date(2026, 4, 15, 23, 15, 0), // 23:15 local
    });
    const created = store.create("OneHit", { experienceMode: "adult" });
    if (!created.ok) throw new Error("Failed to create profile");
    const pid = created.player.id;

    const flushed = store.flushSessionStats(pid, {
      kind: "song",
      summary: oneHitSummary,
      playTimeSec: 120,
      completed: true,
      songId: "long-song-500",
    });

    expect(flushed?.newlyUnlocked.map((a) => a.id)).not.toContain("quiet_neighbors");
    expect(flushed?.newlyUnlocked.map((a) => a.id)).not.toContain("never_give_up");
    expect(store.active()!.stats.lateNightCount).toBe(0);
    expect(store.active()!.stats.neverGiveUpCount).toBe(0);

    // Playing 10 real hits out of 500 notes (>= minEngagementHits = 10) qualifies!
    const tenHitsSummary = {
      ...oneHitSummary,
      perfect: 10,
      miss: 490,
      accuracy: 2,
    };
    expect(hasMinimumEngagement(tenHitsSummary)).toBe(true);
    const qualified = store.flushSessionStats(pid, {
      kind: "song",
      summary: tenHitsSummary,
      playTimeSec: 120,
      completed: true,
      songId: "long-song-500",
    });
    const unlockedIds = qualified?.newlyUnlocked.map((a) => a.id) ?? [];
    expect(unlockedIds).toContain("quiet_neighbors");
    expect(unlockedIds).toContain("never_give_up");
  });
});
