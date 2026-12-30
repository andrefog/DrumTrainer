import { DEFAULT_HIT_WINDOW_PRESET, getHitWindows } from "../judge/hitWindows";
import { activeLoopSpan, spanPreview, type LoopMarks } from "../train/loop";

/** The playhead has reached the loop end and the count-in is not in the way. */
export function loopShouldRestart(input: {
  marks: LoopMarks;
  position: number;
  counting: boolean;
  locked: boolean;
  playing: boolean;
}): boolean {
  const span = activeLoopSpan(input.marks);
  if (!span || input.counting || input.locked) return false;
  if (!input.playing) return false;
  return input.position >= span.b;
}

/** A marked sheet passage (with Loop off) has reached its end and should stop silently. */
export function selectionShouldStop(input: {
  marks: LoopMarks;
  position: number;
  counting: boolean;
  locked: boolean;
  playing: boolean;
}): boolean {
  if (input.marks.enabled || input.counting || input.locked || !input.playing) return false;
  const span = spanPreview(input.marks);
  if (!span) return false;
  return input.position >= span.b;
}

/** A one-pass chart has reached its last beat, outside a loop, after the active hit window closes. */
export function songShouldFinish(input: {
  finished: boolean;
  counting: boolean;
  locked: boolean;
  once: boolean;
  loopOn: boolean;
  playing: boolean;
  now: number;
  endAt: number;
  /** Optional late-hit grace period in seconds (defaults to the active profile's `poorMs / 1000`). */
  graceSec?: number;
}): boolean {
  if (input.finished || input.counting || input.locked) return false;
  if (!input.once || input.loopOn) return false;
  if (!input.playing) return false;
  const graceSec =
    input.graceSec != null && Number.isFinite(input.graceSec) && input.graceSec >= 0
      ? input.graceSec
      : getHitWindows(DEFAULT_HIT_WINDOW_PRESET).poorMs / 1000;
  return input.now >= input.endAt + graceSec;
}
