import { afterEach, describe, expect, it, vi } from "vitest";
import { hitTrace } from "../debug/hitTrace";
import { GameEngine } from "../engine/GameEngine";
import { isFullSongRunEligible } from "../judge/bestRun";
import type { Score } from "../types/score";
import {
  FULL_SONG_LOOP_COUNTDOWN_MS,
  FULL_SONG_LOOP_COUNTDOWN_SEC,
  computeCountdownDisplay,
  shouldAutoRestartSummary,
  startCountdownTimer,
} from "./autoRestart";
import { emptyLoop, toggleLoop } from "./loop";

function makeShortSongScore(): Score {
  return {
    version: 1,
    title: "Teste Loop Inteiro",
    bpm: 120,
    timeSignature: [4, 4],
    audio: { drums: null, backing: null },
    sections: [{ id: "s1", name: "Groove", startBar: 0, barCount: 1, kind: "groove" }],
    notes: [
      { bar: 0, t: 0, piece: "kick", vel: 100 },
      { bar: 0, t: 2, piece: "snare", vel: 100 },
    ],
  };
}

function installFakeWindowAndAudio() {
  let fakeNow = 10;
  let ctxState: AudioContextState = "running";
  let resumeCalls = 0;

  const makeParam = () => ({
    value: 1,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  });

  const fakeCtx = {
    get currentTime() {
      return fakeNow;
    },
    get state() {
      return ctxState;
    },
    sampleRate: 44100,
    destination: {},
    resume: vi.fn(async () => {
      resumeCalls += 1;
      ctxState = "running";
    }),
    createGain: vi.fn(() => ({ gain: makeParam(), connect: vi.fn(), disconnect: vi.fn() })),
    createOscillator: vi.fn(() => ({
      type: "sine",
      frequency: makeParam(),
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => ({
      type: "bandpass",
      frequency: makeParam(),
      Q: makeParam(),
      connect: vi.fn(),
    })),
    createBuffer: vi.fn((ch: number, len: number, sr: number) => ({
      numberOfChannels: ch,
      length: len,
      sampleRate: sr,
      duration: len / sr,
      getChannelData: () => new Float32Array(len),
    })),
    createBufferSource: vi.fn(() => ({
      buffer: null,
      playbackRate: makeParam(),
      loop: false,
      loopStart: 0,
      loopEnd: 0,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createDynamicsCompressor: vi.fn(() => ({
      threshold: makeParam(),
      knee: makeParam(),
      ratio: makeParam(),
      attack: makeParam(),
      release: makeParam(),
      connect: vi.fn(),
    })),
  } as unknown as AudioContext;

  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: globalThis.setInterval.bind(globalThis),
    clearInterval: globalThis.clearInterval.bind(globalThis),
    AudioContext: vi.fn(() => fakeCtx),
  };

  return {
    fakeCtx,
    setNow(sec: number) {
      fakeNow = sec;
    },
    setCtxState(state: AudioContextState) {
      ctxState = state;
    },
    getResumeCalls() {
      return resumeCalls;
    },
    restore() {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    },
  };
}

describe("Full-song loop auto-restart policy & countdown math", () => {
  it("enables auto-restart ONLY when song completes naturally with full-song Loop ON and no A–B marks", () => {
    const loopOff = emptyLoop();
    const loopFullSong = toggleLoop(loopOff).marks;
    const loopAB = { aSec: 0, bSec: 4, enabled: true };

    // 1. Loop OFF -> never auto-restarts
    expect(
      shouldAutoRestartSummary({
        reason: "completed",
        loop: loopOff,
        hasManualSelection: false,
        canAutoRestart: true,
      }),
    ).toBe(false);

    // 2. Loop A–B -> never auto-restarts (keeps continuous A–B loop)
    expect(
      shouldAutoRestartSummary({
        reason: "completed",
        loop: loopAB,
        hasManualSelection: false,
        canAutoRestart: true,
      }),
    ).toBe(false);

    // 3. Loop full-song + completed naturally -> auto-restarts!
    expect(
      shouldAutoRestartSummary({
        reason: "completed",
        loop: loopFullSong,
        hasManualSelection: false,
        canAutoRestart: true,
      }),
    ).toBe(true);

    // 4. Loop full-song + manual Stop -> does NOT auto-restart
    expect(
      shouldAutoRestartSummary({
        reason: "stopped",
        loop: loopFullSong,
        hasManualSelection: false,
        canAutoRestart: true,
      }),
    ).toBe(false);

    // 5. Left gameplay / modal hidden / manual selection -> does NOT auto-restart
    expect(
      shouldAutoRestartSummary({
        reason: "completed",
        loop: loopFullSong,
        hasManualSelection: true,
        canAutoRestart: true,
      }),
    ).toBe(false);
    expect(
      shouldAutoRestartSummary({
        reason: "completed",
        loop: loopFullSong,
        hasManualSelection: false,
        canAutoRestart: false,
      }),
    ).toBe(false);
  });

  it("formats 6-second countdown label and progress cleanly", () => {
    expect(FULL_SONG_LOOP_COUNTDOWN_SEC).toBe(6);
    expect(FULL_SONG_LOOP_COUNTDOWN_MS).toBe(6000);

    const start = computeCountdownDisplay(6000);
    expect(start.secondsLeft).toBe(6);
    expect(start.progress).toBe(1);
    expect(start.label).toBe("Reiniciando em 6s...");

    const mid = computeCountdownDisplay(2400);
    expect(mid.secondsLeft).toBe(3);
    expect(mid.progress).toBeCloseTo(0.4, 5);
    expect(mid.label).toBe("Reiniciando em 3s...");

    const end = computeCountdownDisplay(0);
    expect(end.secondsLeft).toBe(0);
    expect(end.progress).toBe(0);
    expect(end.label).toBe("Reiniciando...");
  });

  it("keeps full-song loop runs eligible to save BestRun records (unlike A–B loop marks)", () => {
    const loopFullSong = toggleLoop(emptyLoop()).marks;
    const summary = {
      score: 1800,
      accuracy: 95,
      perfect: 19,
      good: 1,
      poor: 0,
      miss: 0,
      maxCombo: 20,
      averageMs: -4,
      tendency: "no tempo" as const,
    };
    expect(
      isFullSongRunEligible({
        summary,
        hasManualSelection: false,
        hasLoopMarks: Boolean(loopFullSong.aSec != null || loopFullSong.bSec != null),
        eligibleNoteCount: 20,
      }),
    ).toBe(true);
  });
});

describe("startCountdownTimer lifecycle (zero orphan timers)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts down 6 -> 0 and fires onComplete exactly once at 6000ms", () => {
    vi.useFakeTimers();
    const seenSeconds: number[] = [];
    const onComplete = vi.fn();

    const handle = startCountdownTimer({
      durationMs: 6000,
      onSecondChange: (s) => seenSeconds.push(s),
      onComplete,
    });

    vi.advanceTimersByTime(3000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(seenSeconds).toEqual([5, 4, 3]);

    vi.advanceTimersByTime(3000);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(seenSeconds).toEqual([5, 4, 3, 2, 1, 0]);

    // Advancing further must never fire a second time or leave active timers
    vi.advanceTimersByTime(15000);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    handle.stop();
  });

  it("cancels immediately via stop() with zero orphan timers and never fires onComplete", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();

    const handle = startCountdownTimer({
      durationMs: 6000,
      onSecondChange: () => {},
      onComplete,
    });

    vi.advanceTimersByTime(2100);
    handle.stop();
    expect(vi.getTimerCount()).toBe(0);

    vi.advanceTimersByTime(30000);
    expect(onComplete).not.toHaveBeenCalled();
  });
});

describe("GameEngine 3-state Loop, AudioContext reuse, clean reset, and Trace integrity", () => {
  afterEach(() => {
    hitTrace.setEnabled(false);
    hitTrace.clear();
  });

  it("finishes naturally in full-song loop, reuses & resumes AudioContext on replay, resets all state, and preserves Trace buffer", async () => {
    const env = installFakeWindowAndAudio();
    try {
      const engine = new GameEngine();
      engine.clock.ctx = env.fakeCtx;
      engine.setCountInStyle("classic");

      await engine.loadScore(makeShortSongScore(), true);
      const fullSongLoop = toggleLoop(emptyLoop()).marks;
      engine.setLoop(fullSongLoop);
      expect(engine.clock.loopBeatSpan).toBeNull();

      // Enable Trace Mode and record an event + dangling active input to verify resetTransientState
      hitTrace.clear();
      hitTrace.setRecordOnlyWhilePlaying(false);
      hitTrace.start();
      hitTrace.recordInput({
        source: "midi",
        velocity: 100,
        mappedPiece: "kick",
        stageBlocked: null,
        isPlaying: true,
      });
      const eventsBeforeRestart = hitTrace.getSnapshot().eventCount;
      expect(eventsBeforeRestart).toBe(1);

      // Start attempt 1 directly at beat 0 (count-in bypassed for deterministic beat timing)
      engine.clock.parkStopped(0);
      await engine.clock.play();
      // Sync origin to fakeNow = 10.0 so beat 0 = 10.0s, beat 2 = 11.0s, endBeat(4) = 12.0s
      engine.clock.origin = 10.0;

      // Hit kick on beat 0 and snare on beat 2
      env.setNow(10.0);
      engine.judge.registerInput("kick", 110, "midi");
      env.setNow(11.0);
      engine.judge.registerInput("snare", 110, "midi");
      expect(engine.judge.combo).toBe(2);
      expect(engine.judge.score).toBeGreaterThan(0);

      // Advance past song end (12.0s + GOOD_MS/1000) and run clock tick
      env.setNow(12.25);
      (engine as unknown as { onClockTick: () => void }).onClockTick();

      const snapAfterEnd = engine.snapshot();
      expect(snapAfterEnd.summary).not.toBeNull();
      expect(snapAfterEnd.summaryReason).toBe("completed");
      expect(snapAfterEnd.summarySeq).toBe(1);
      expect(snapAfterEnd.playing).toBe(false);
      expect(snapAfterEnd.loopOn).toBe(true);
      expect(snapAfterEnd.loopA).toBeNull();
      expect(snapAfterEnd.loopB).toBeNull();

      // Simulate Chrome/Android suspending the AudioContext during the 6s result screen
      env.setCtxState("suspended");
      const ctxBeforeReplay = engine.clock.ctx;

      // Auto-restart via replay() -> must reuse exact same AudioContext, resume it, start count-in, and fully reset state
      const replayError = await engine.replay();
      expect(replayError).toBeNull();
      expect(engine.clock.ctx).toBe(ctxBeforeReplay);
      expect(env.getResumeCalls()).toBe(1);
      expect(engine.clock.ctx?.state).toBe("running");

      // Full reset verified: combo, score, judged notes, floaters, hitTimes, count-in armed & counting
      expect(engine.judge.combo).toBe(0);
      expect(engine.judge.score).toBe(0);
      expect(engine.judge.perfect).toBe(0);
      expect(engine.judge.miss).toBe(0);
      expect(engine.judge.floaters).toEqual([]);
      expect(Object.keys(engine.judge.hitTimes)).toHaveLength(0);
      expect(engine.loop.active.every((n) => !n.hit && !n.missed && n.judgment === null)).toBe(true);
      expect(engine.snapshot().countIn).not.toBeNull();

      // Trace buffer was NOT wiped or corrupted across the auto-restart
      expect(hitTrace.isRecording()).toBe(true);
      expect(hitTrace.getSnapshot().eventCount).toBeGreaterThanOrEqual(eventsBeforeRestart);
      // A new input in attempt 2 is recorded cleanly without corrupting attempt 1's events
      hitTrace.annotateJudgment({
        piece: "snare",
        verdict: "perfect",
        isPlaying: true,
      });
      expect(hitTrace.getEvents().length).toBeGreaterThanOrEqual(eventsBeforeRestart);

      // Manual Stop must mark summaryReason = "stopped" (never auto-restarting)
      engine.setCountInStyle("off");
      await engine.replay();
      engine.clock.origin = 15.0;
      env.setNow(15.0);
      engine.judge.registerInput("kick", 100, "midi");
      engine.stopReset();
      expect(engine.snapshot().summaryReason).toBe("stopped");
    } finally {
      env.restore();
    }
  });

  it("does NOT finish or publish summary when an A–B section loop is active", async () => {
    const env = installFakeWindowAndAudio();
    try {
      const engine = new GameEngine();
      engine.clock.ctx = env.fakeCtx;
      engine.setCountInStyle("off");

      await engine.loadScore(makeShortSongScore(), true);
      engine.setLoop({ aSec: 0, bSec: 2, enabled: true });
      expect(engine.clock.loopBeatSpan).toEqual({ startBeat: 0, endBeat: 4 });

      engine.clock.parkStopped(0);
      await engine.clock.play();
      engine.clock.origin = 10.0;
      env.setNow(10.0);
      engine.judge.registerInput("kick", 110, "midi");

      // Advance way past song duration: A–B loop stays active and never finishes
      env.setNow(18.0);
      (engine as unknown as { onClockTick: () => void }).onClockTick();

      const snap = engine.snapshot();
      expect(snap.summary).toBeNull();
      expect(snap.summarySeq).toBe(0);
      expect(snap.playing).toBe(true);
    } finally {
      env.restore();
    }
  });

  it("clears summary when switching to a different song (prevents stale modal/timer)", async () => {
    const env = installFakeWindowAndAudio();
    try {
      const engine = new GameEngine();
      engine.clock.ctx = env.fakeCtx;
      engine.setCountInStyle("off");

      await engine.loadScore(makeShortSongScore(), true);
      engine.clock.parkStopped(0);
      await engine.clock.play();
      engine.clock.origin = 10.0;
      env.setNow(10.0);
      engine.judge.registerInput("kick", 110, "midi");
      env.setNow(12.25);
      (engine as unknown as { onClockTick: () => void }).onClockTick();
      expect(engine.snapshot().summary).not.toBeNull();

      // Loading a new song clears summary and summaryReason immediately
      await engine.loadScore(makeShortSongScore(), true);
      expect(engine.snapshot().summary).toBeNull();
      expect(engine.snapshot().summaryReason).toBeNull();
    } finally {
      env.restore();
    }
  });
});
