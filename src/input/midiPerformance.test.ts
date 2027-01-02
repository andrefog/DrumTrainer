import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioClock } from "../audio/AudioClock";
import { Synth } from "../audio/Synth";
import { hitTrace } from "../debug/hitTrace";
import { GameEngine } from "../engine/GameEngine";
import { HitJudge } from "../judge/HitJudge";
import { parseCanvasPerformanceMode, resolveCanvasDpr } from "../render/canvasPerformance";
import { ScoreLoop } from "../score/ScoreLoop";
import type { Score } from "../types/score";
import { InputHub } from "./InputHub";

function makeChordScore(pieces: Score["notes"][number]["piece"][]): Score {
  return {
    version: 1,
    title: "Chord & Fast-Path Perf Test",
    bpm: 120,
    timeSignature: [4, 4],
    audio: { drums: null, backing: null },
    sections: [{ id: "s0", name: "Groove", startBar: 0, barCount: 4, kind: "groove" }],
    notes: pieces.map((piece) => ({ bar: 1, t: 0, piece, vel: 100 })),
  };
}

function dispatchRawMidi(hub: InputHub, bytes: number[], timeStamp = 10_000) {
  (hub as unknown as { _onMidi: (ev: MIDIMessageEvent) => void })._onMidi({
    data: new Uint8Array(bytes),
    timeStamp,
  } as MIDIMessageEvent);
}

describe("MIDI fast-path, concatenated packets, deferred HUD batching, and canvas DPR cap", () => {
  afterEach(() => {
    hitTrace.stop();
    hitTrace.clear();
    vi.restoreAllMocks();
  });

  it("1. ignores 0xF8 MIDI Clock and 0xFE Active Sensing immediately on fast-path without reading performance.now() or firing judge/listeners", () => {
    hitTrace.stop();
    hitTrace.clear();

    const clock = new AudioClock();
    clock.setBpm(120);
    clock.playing = true;
    clock.paused = false;

    const synth = new Synth(clock);
    const loop = new ScoreLoop(clock, synth);
    loop.load(makeChordScore(["snare"]), true);
    loop.ensureFuture(4);

    const judge = new HitJudge(clock, synth, loop);
    const registerSpy = vi.spyOn(judge, "registerInput");
    const perfNowSpy = vi.spyOn(performance, "now");

    const hub = new InputHub(clock, judge);
    const onMidiEvent = vi.fn();
    const onMidiMonitor = vi.fn();
    const onHit = vi.fn();
    const onPiece = vi.fn();
    const onKind = vi.fn();
    hub.listeners = { onMidiEvent, onMidiMonitor, onHit, onPiece, onKind };

    // Simulate 100 real-time clock / active sensing bursts from Alesis Nitro Pro
    for (let i = 0; i < 50; i++) {
      dispatchRawMidi(hub, [0xf8], 10_000 + i * 20);
      dispatchRawMidi(hub, [0xfe], 10_010 + i * 20);
    }

    expect(perfNowSpy).not.toHaveBeenCalled();
    expect(registerSpy).not.toHaveBeenCalled();
    expect(onMidiEvent).not.toHaveBeenCalled();
    expect(onMidiMonitor).not.toHaveBeenCalled();
    expect(onHit).not.toHaveBeenCalled();
    expect(onPiece).not.toHaveBeenCalled();
    expect(onKind).not.toHaveBeenCalled();
  });

  it("2. decodes concatenated multi-NoteOn packets (2-note and 3-note Uint8Array) without losing hits", () => {
    hitTrace.stop();
    hitTrace.clear();

    let fakeNowSec = 2.0; // beat 4 at 120 BPM
    const clock = new AudioClock();
    clock.setBpm(120);
    clock.playing = true;
    clock.paused = false;
    vi.spyOn(clock, "now").mockImplementation(() => fakeNowSec);
    vi.spyOn(clock, "effectiveNow").mockImplementation(() => fakeNowSec);
    vi.spyOn(clock, "currentBeat").mockImplementation(() => fakeNowSec * 2);
    vi.spyOn(clock, "effectiveBeat").mockImplementation(() => fakeNowSec * 2);
    vi.spyOn(clock, "timeForBeat").mockImplementation((beat) => beat * 0.5);
    vi.spyOn(clock, "beatDuration").mockImplementation(() => 0.5);

    const synth = new Synth(clock);
    const hitSpy = vi.spyOn(synth, "hit").mockImplementation(() => true);
    const padHitSpy = vi.spyOn(synth, "padHit").mockImplementation(() => true);
    const getMixSpy = vi.spyOn(synth, "getMix");

    const loop = new ScoreLoop(clock, synth);
    loop.load(makeChordScore(["kick", "snare", "hihat_closed"]), true);
    loop.ensureFuture(4);

    const judge = new HitJudge(clock, synth, loop);
    judge.difficulty = "baqueta";
    const hub = new InputHub(clock, judge);
    hub.setDebounceMs(25);
    hub.setMinVelocity(4);

    vi.spyOn(performance, "now").mockReturnValue(25_000);

    // 3 simultaneous NoteOns concatenated into a single 9-byte MIDI packet (kick=36, snare=38, hihat_closed=42)
    dispatchRawMidi(hub, [0x99, 36, 110, 0x99, 38, 100, 0x99, 42, 85], 25_000);

    expect(judge.perfect).toBe(3);
    expect(loop.active.every((n) => n.hit)).toBe(true);
    // MIDI hits never invoke Web Audio synth or allocate mix snapshots
    expect(hitSpy).not.toHaveBeenCalled();
    expect(padHitSpy).not.toHaveBeenCalled();
    expect(getMixSpy).not.toHaveBeenCalled();

    // Also test 2-note concatenated packet with interleaved 0xF8 clock byte while trace is OFF
    loop.load(makeChordScore(["snare", "crash"]), true);
    loop.ensureFuture(4);
    judge.reset();
    vi.spyOn(performance, "now").mockReturnValue(26_000);
    dispatchRawMidi(hub, [0xf8, 0x99, 38, 96, 0x99, 49, 102], 26_000);

    expect(judge.perfect).toBe(2);
    expect(loop.active.every((n) => n.hit)).toBe(true);
  });

  it("3. coalesces a 3-note simultaneous MIDI chord into zero synchronous/microtask HUD commits and a single frame commit", async () => {
    const engine = new GameEngine();
    const score = makeChordScore(["kick", "snare", "hihat_closed"]);
    await engine.loadScore(score, true, true);

    const fakeNowSec = 2.0; // beat 4 at 120 BPM
    engine.clock.setBpm(120);
    engine.clock.playing = true;
    engine.clock.paused = false;
    vi.spyOn(engine.clock, "now").mockReturnValue(fakeNowSec);
    vi.spyOn(engine.clock, "effectiveNow").mockReturnValue(fakeNowSec);
    vi.spyOn(engine.clock, "currentBeat").mockReturnValue(fakeNowSec * 2);
    vi.spyOn(engine.clock, "effectiveBeat").mockReturnValue(fakeNowSec * 2);
    vi.spyOn(engine.clock, "timeForBeat").mockImplementation((beat) => beat * 0.5);
    vi.spyOn(engine.clock, "beatDuration").mockReturnValue(0.5);
    engine.loop.ensureFuture(4);
    engine.judge.difficulty = "baqueta";

    // Capture rAF callbacks deterministically so we can assert exact commit timing
    const rafQueue: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {});

    const hudListener = vi.fn();
    const unsubHud = engine.subscribe(hudListener);
    hudListener.mockClear(); // ignore initial synchronous snapshot on subscribe

    const traceListener = vi.fn();
    const unsubTrace = hitTrace.subscribe(traceListener);
    hitTrace.clear();
    hitTrace.start();
    traceListener.mockClear();

    vi.spyOn(performance, "now").mockReturnValue(30_000);

    // Fire 3 separate MIDI messages back-to-back (exact Android USB MIDI chord arrival pattern)
    dispatchRawMidi(engine.input, [0x99, 36, 115], 30_000);
    dispatchRawMidi(engine.input, [0x99, 38, 102], 30_000);
    dispatchRawMidi(engine.input, [0x99, 42, 88], 30_000);

    // All 3 hits are judged immediately in engine state
    expect(engine.judge.perfect).toBe(3);

    // ZERO synchronous HUD or Trace React notifications fired during onmidimessage
    expect(hudListener).not.toHaveBeenCalled();
    expect(traceListener).not.toHaveBeenCalled();

    // Drain microtask queue (previously queueMicrotask fired a full React render between chord notes!)
    await Promise.resolve();
    await Promise.resolve();
    expect(hudListener).not.toHaveBeenCalled();
    expect(traceListener).not.toHaveBeenCalled();

    // Flush the next animation frame -> all 3 chord notes coalesce into ONE single HUD commit!
    const pending = rafQueue.splice(0, rafQueue.length);
    for (const cb of pending) cb(30_016);

    expect(hudListener).toHaveBeenCalledTimes(1);
    expect(hudListener.mock.calls[0]?.[0]?.perfect).toBe(3);
    expect(traceListener).toHaveBeenCalledTimes(1);

    unsubHud();
    unsubTrace();
    vi.unstubAllGlobals();
  });

  it("4. caps canvas DPR safely for Android/touch devices and Tablet performance mode", () => {
    // Android / touch device in auto mode -> capped at 1× even on DPR 3 screens
    expect(resolveCanvasDpr("auto", 3, true)).toBe(1);
    expect(resolveCanvasDpr("auto", 2, true)).toBe(1);

    // Desktop in auto or quality mode -> capped at 1.5× (never wastes GPU at 2×-3×)
    expect(resolveCanvasDpr("auto", 2.5, false)).toBe(1.5);
    expect(resolveCanvasDpr("quality", 3, true)).toBe(1.5);
    expect(resolveCanvasDpr("quality", 1.25, false)).toBe(1.25);

    // Explicit Tablet / Lite mode -> always 1×
    expect(resolveCanvasDpr("tablet", 3, false)).toBe(1);

    // Mode parser validates persisted values cleanly
    expect(parseCanvasPerformanceMode("tablet")).toBe("tablet");
    expect(parseCanvasPerformanceMode("quality")).toBe("quality");
    expect(parseCanvasPerformanceMode("invalid")).toBe("auto");
  });
});
