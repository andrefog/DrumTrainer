import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioClock } from "./AudioClock";
import { StartScreenAudioPlayer } from "./startScreenTheme";
import { Render } from "../render/Render";
import type { HitJudge } from "../judge/HitJudge";
import type { ScoreLoop } from "../score/ScoreLoop";

describe("AudioContext autoplay policy safety (zero console spam without user gesture)", () => {
  const originalWindow = globalThis.window;
  const originalNavigator = globalThis.navigator;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true, writable: true });
    }
    if (originalNavigator === undefined) {
      delete (globalThis as Record<string, unknown>).navigator;
    } else {
      Object.defineProperty(globalThis, "navigator", { value: originalNavigator, configurable: true, writable: true });
    }
  });

  it("never constructs AudioContext or spams resume() during 10 seconds of idle 60fps clock/render ticks without a user gesture", async () => {
    const resumeSpy = vi.fn(async () => {
      fakeCtx.state = "running";
    });
    const fakeCtx = {
      state: "suspended" as AudioContextState,
      currentTime: 0,
      resume: resumeSpy,
      destination: {},
    };
    const AudioContextCtor = vi.fn(function MockAudioContext() {
      return fakeCtx;
    });
    const listeners = new Map<string, Set<() => void>>();

    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: {
        AudioContext: AudioContextCtor,
        addEventListener: vi.fn((type: string, fn: () => void) => {
          if (!listeners.has(type)) listeners.set(type, new Set());
          listeners.get(type)!.add(fn);
        }),
        removeEventListener: vi.fn((type: string, fn: () => void) => {
          listeners.get(type)?.delete(fn);
        }),
        devicePixelRatio: 1,
      },
    });
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      writable: true,
      value: {
        userActivation: { isActive: false, hasBeenActive: false },
      },
    });

    const clock = new AudioClock();
    const loop = { active: [], ensureFuture: vi.fn() } as unknown as ScoreLoop;
    const judge = {
      scanMisses: vi.fn(),
      updateVisuals: vi.fn(),
      hitTimes: {},
      pieceFlash: {},
      kickFlash: 0,
    } as unknown as HitJudge;
    const render = new Render(clock, loop, judge);

    // Simulate 10 seconds of idle 60fps frames (600 ticks) reading clock & drawing with no user gesture
    for (let frame = 0; frame < 600; frame++) {
      expect(clock.now()).toBe(0);
      expect(clock.currentBeat()).toBe(0);
      expect(clock.effectiveBeat()).toBe(0);
      render.draw(1 / 60);
    }

    // Zero AudioContext instantiations and zero resume() calls while idle
    expect(AudioContextCtor).not.toHaveBeenCalled();
    expect(resumeSpy).not.toHaveBeenCalled();

    // Even if audio decoding/setup lazily calls ensure() before any gesture, it must NOT spam resume()
    for (let i = 0; i < 10; i++) {
      clock.ensure();
    }
    expect(AudioContextCtor).toHaveBeenCalledTimes(1);
    expect(resumeSpy).not.toHaveBeenCalled();
    // A single global pointerdown/keydown unlock listener is armed once
    expect(listeners.get("pointerdown")?.size).toBe(1);
    expect(listeners.get("keydown")?.size).toBe(1);

    // Once a real user gesture fires (pointerdown), resume() runs cleanly once and unlocks the context
    for (const fn of [...(listeners.get("pointerdown") ?? [])]) fn();
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(listeners.get("pointerdown")?.size).toBe(0);
  });

  it("StartScreenAudioPlayer skips creating/resuming AudioContext before userActivation on tryAutoplay()", async () => {
    const AudioContextCtor = vi.fn();
    const AudioCtor = vi.fn();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: {
        AudioContext: AudioContextCtor,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      writable: true,
      value: {
        userActivation: { isActive: false, hasBeenActive: false },
      },
    });
    const originalAudio = (globalThis as Record<string, unknown>).Audio;
    (globalThis as Record<string, unknown>).Audio = AudioCtor;

    try {
      const player = new StartScreenAudioPlayer("/audio/theme-start.mp3");
      const ok = await player.tryAutoplay();
      expect(ok).toBe(false);
      expect(player.snapshot().autoplayBlocked).toBe(true);
      expect(AudioContextCtor).not.toHaveBeenCalled();
      player.dispose();
    } finally {
      if (originalAudio === undefined) {
        delete (globalThis as Record<string, unknown>).Audio;
      } else {
        (globalThis as Record<string, unknown>).Audio = originalAudio;
      }
    }
  });
});
