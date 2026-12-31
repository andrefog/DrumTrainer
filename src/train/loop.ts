import { translate } from "../i18n/runtime";
/** Minimum A–B span so a loop cannot collapse into a click. */
export const MIN_LOOP_SEC = 0.25;

export type LoopMarks = {
  aSec: number | null;
  bSec: number | null;
  enabled: boolean;
};

/**
 * Explicit 3-state Loop model:
 * - `"off"`: Loop disabled (song ends normally and waits on the result screen)
 * - `"ab"`: Loop enabled WITH an A–B passage (continuous section loop)
 * - `"full-song"`: Loop enabled WITHOUT an A–B passage (auto-restart after temporary summary)
 */
export type LoopMode = "off" | "ab" | "full-song";

export function emptyLoop(): LoopMarks {
  return { aSec: null, bSec: null, enabled: false };
}

/** True when at least one A or B mark is present on the sheet. */
export function hasLoopMarks(marks: LoopMarks): boolean {
  return marks.aSec != null || marks.bSec != null;
}

function roundSec(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 1000) / 1000;
}

export function withMark(marks: LoopMarks, which: "a" | "b", positionSec: number): LoopMarks {
  const next: LoopMarks = {
    ...marks,
    [which === "a" ? "aSec" : "bSec"]: roundSec(positionSec),
  };
  if (!activeLoopSpan(next)) next.enabled = false;
  return next;
}

/** Ordered span when the loop is armed and long enough to play. */
export function activeLoopSpan(marks: LoopMarks): { a: number; b: number } | null {
  if (!marks.enabled) return null;
  return spanPreview(marks);
}

/** A and B swapped into order, even when the loop is not armed yet. */
export function spanPreview(marks: LoopMarks): { a: number; b: number } | null {
  if (marks.aSec == null || marks.bSec == null) return null;
  const a = Math.min(marks.aSec, marks.bSec);
  const b = Math.max(marks.aSec, marks.bSec);
  if (b - a < MIN_LOOP_SEC) return null;
  return { a, b };
}

/** Resolve the current 3-state Loop mode (`"off" | "ab" | "full-song"`). */
export function resolveLoopMode(marks: LoopMarks): LoopMode {
  if (!marks.enabled) return "off";
  return spanPreview(marks) ? "ab" : "full-song";
}

/** True when Loop is active for the entire song (no A–B span defined). */
export function isFullSongLoop(marks: LoopMarks): boolean {
  return resolveLoopMode(marks) === "full-song";
}

export function toggleLoop(marks: LoopMarks): { marks: LoopMarks; error: string | null } {
  if (marks.enabled) return { marks: { ...marks, enabled: false }, error: null };
  if (spanPreview(marks)) {
    return { marks: { ...marks, enabled: true }, error: null };
  }
  if (hasLoopMarks(marks)) {
    return { marks, error: translate("arraste_um_trecho_na_partitura_pelo_menos_0_25_s") };
  }
  return { marks: { aSec: null, bSec: null, enabled: true }, error: null };
}

export function clearLoop(): LoopMarks {
  return emptyLoop();
}

/**
 * Playhead inside one pattern pass. Imported charts (`once`) use the file clock.
 * Presets keep looping musically, so the bar shows the position inside the pattern.
 */
export function positionInPattern(fileSec: number, patternSec: number, once: boolean): number {
  if (!Number.isFinite(fileSec)) return 0;
  if (once || !(patternSec > 0)) return Math.max(0, fileSec);
  const local = fileSec % patternSec;
  return local < 0 ? local + patternSec : local;
}

export function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const minutes = Math.floor(sec / 60);
  const seconds = Math.floor(sec % 60);
  const tenth = Math.floor((sec - Math.floor(sec)) * 10);
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenth}`;
}
