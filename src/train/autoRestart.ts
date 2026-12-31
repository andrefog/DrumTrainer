import { translate } from "../i18n/runtime";
import { isFullSongLoop, type LoopMarks } from "./loop";

/** Temporary result display duration (seconds) before full-song loop auto-restarts. */
export const FULL_SONG_LOOP_COUNTDOWN_SEC = 6;
export const FULL_SONG_LOOP_COUNTDOWN_MS = FULL_SONG_LOOP_COUNTDOWN_SEC * 1000;

export type SummaryFinishReason = "completed" | "stopped";

/**
 * Pure policy deciding whether the Summary screen should run the automatic
 * full-song restart countdown:
 * - Only on natural song completion (`reason === "completed"`), never on manual Stop.
 * - Only when Loop is enabled WITHOUT an A–B passage (`isFullSongLoop(loop)`).
 * - Only when no manual bar selection is active and the Summary screen is visible.
 */
export function shouldAutoRestartSummary(input: {
  reason: SummaryFinishReason | null;
  loop: LoopMarks;
  hasManualSelection: boolean;
  canAutoRestart: boolean;
}): boolean {
  if (!input.canAutoRestart) return false;
  if (input.reason !== "completed") return false;
  if (input.hasManualSelection) return false;
  return isFullSongLoop(input.loop);
}

export type CountdownDisplay = {
  remainingMs: number;
  secondsLeft: number;
  totalSeconds: number;
  progress: number;
  label: string;
};

/** Compute rounded countdown seconds, normalized `[0..1]` bar fill, and PT-BR label. */
export function computeCountdownDisplay(
  remainingMs: number,
  totalMs = FULL_SONG_LOOP_COUNTDOWN_MS,
): CountdownDisplay {
  const safeTotalMs =
    Number.isFinite(totalMs) && totalMs > 0 ? totalMs : FULL_SONG_LOOP_COUNTDOWN_MS;
  const totalSeconds = Math.max(1, Math.ceil(safeTotalMs / 1000));
  const clampedMs = Math.max(
    0,
    Math.min(safeTotalMs, Number.isFinite(remainingMs) ? remainingMs : 0),
  );
  const secondsLeft = clampedMs > 0 ? Math.ceil(clampedMs / 1000) : 0;
  const progress = clampedMs / safeTotalMs;
  const label = secondsLeft > 0 ? translate("reiniciando_em_s", { secondsLeft }) : translate("reiniciando");
  return {
    remainingMs: clampedMs,
    secondsLeft,
    totalSeconds,
    progress,
    label,
  };
}

export type CountdownTimerHandle = {
  /** Immediately stops all pending timers; idempotent and safe to call multiple times. */
  stop: () => void;
};

/**
 * Starts a self-cleaning countdown controller with a single authoritative deadline
 * timeout plus a lightweight 100ms ticker that emits only on whole-second changes.
 * Guarantees zero orphan timers and at-most-once completion callback.
 */
export function startCountdownTimer(input: {
  durationMs?: number;
  onSecondChange: (secondsLeft: number) => void;
  onComplete: () => void;
}): CountdownTimerHandle {
  const durationMs =
    input.durationMs != null && Number.isFinite(input.durationMs) && input.durationMs > 0
      ? input.durationMs
      : FULL_SONG_LOOP_COUNTDOWN_MS;
  const totalSeconds = Math.max(1, Math.ceil(durationMs / 1000));
  const deadline = Date.now() + durationMs;

  let disposed = false;
  let triggered = false;
  let lastSeconds = totalSeconds;

  const stop = () => {
    if (disposed) return;
    disposed = true;
    clearTimeout(timeoutId);
    clearInterval(intervalId);
  };

  const fireOnce = () => {
    if (disposed || triggered) return;
    triggered = true;
    clearTimeout(timeoutId);
    clearInterval(intervalId);
    if (lastSeconds !== 0) {
      lastSeconds = 0;
      input.onSecondChange(0);
    }
    input.onComplete();
  };

  const timeoutId = setTimeout(fireOnce, durationMs);
  const intervalId = setInterval(() => {
    if (disposed || triggered) return;
    const leftMs = Math.max(0, deadline - Date.now());
    const nextSeconds = leftMs > 0 ? Math.ceil(leftMs / 1000) : 0;
    if (nextSeconds !== lastSeconds) {
      lastSeconds = nextSeconds;
      input.onSecondChange(nextSeconds);
    }
    if (leftMs <= 0) {
      fireOnce();
    }
  }, 100);

  return { stop };
}
