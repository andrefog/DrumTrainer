import { useCallback, useEffect, useRef, useState } from "react";
import {
  FULL_SONG_LOOP_COUNTDOWN_MS,
  computeCountdownDisplay,
  startCountdownTimer,
} from "../train/autoRestart";

export type AutoRestartCountdownState = {
  /** True while the timer is actively counting down to auto-restart. */
  active: boolean;
  /** True when the user cancelled the auto-restart for this summary session. */
  cancelled: boolean;
  /** Whole seconds remaining (`6 -> 1`, `0` at trigger). */
  secondsLeft: number;
  /** Total configured countdown seconds (default 6). */
  totalSeconds: number;
  /** Total configured countdown duration in milliseconds. */
  durationMs: number;
  /** Normalized `[0..1]` remaining ratio for progress display. */
  progress: number;
  /** PT-BR status label (`Reiniciando em 6s...`). */
  label: string;
  /** Stable session key for resetting CSS animations per attempt. */
  sessionKey: number;
  /** Immediately stops the timer and keeps the summary open for inspection. */
  cancel: () => void;
};

/**
 * Manages the temporary Summary countdown before automatic full-song restart.
 * Delegates scheduling to `startCountdownTimer` for zero orphan timers on
 * cancel, modal close, song switch, or unmount.
 */
export function useAutoRestartCountdown(input: {
  enabled: boolean;
  sessionKey: number;
  durationMs?: number;
  onTrigger: () => void;
}): AutoRestartCountdownState {
  const { enabled, sessionKey, durationMs = FULL_SONG_LOOP_COUNTDOWN_MS, onTrigger } = input;
  const safeDurationMs =
    Number.isFinite(durationMs) && durationMs > 0 ? durationMs : FULL_SONG_LOOP_COUNTDOWN_MS;
  const totalSeconds = Math.max(1, Math.ceil(safeDurationMs / 1000));

  const [cancelledKey, setCancelledKey] = useState<number | null>(null);
  const [tickState, setTickState] = useState<{ key: number; secondsLeft: number }>({
    key: sessionKey,
    secondsLeft: totalSeconds,
  });

  const onTriggerRef = useRef(onTrigger);
  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);

  const cancelled = enabled && cancelledKey === sessionKey;
  const active = enabled && !cancelled;

  const cancel = useCallback(() => {
    setCancelledKey(sessionKey);
  }, [sessionKey]);

  useEffect(() => {
    if (!active) return;

    const handle = startCountdownTimer({
      durationMs: safeDurationMs,
      onSecondChange: (secondsLeft) => {
        setTickState({ key: sessionKey, secondsLeft });
      },
      onComplete: () => {
        onTriggerRef.current();
      },
    });

    return () => {
      handle.stop();
    };
  }, [active, safeDurationMs, sessionKey]);

  const effectiveSeconds = tickState.key === sessionKey ? tickState.secondsLeft : totalSeconds;
  const display = computeCountdownDisplay(effectiveSeconds * 1000, safeDurationMs);

  return {
    active,
    cancelled,
    secondsLeft: display.secondsLeft,
    totalSeconds: display.totalSeconds,
    durationMs: safeDurationMs,
    progress: display.progress,
    label: display.label,
    sessionKey,
    cancel,
  };
}
