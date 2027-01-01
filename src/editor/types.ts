import { translate } from "../i18n/runtime";
import type { Song } from "../song/types";

/** Editor session. `barCount` keeps empty bars that the note list cannot express. */
export type EditorDoc = {
  song: Song;
  barCount: number;
};

export const SUBDIVISIONS = [
  { id: "quarter", get label() { return translate("n_1_4_seminima"); }, quarters: 1 },
  { id: "eighth", get label() { return translate("n_1_8_colcheia"); }, quarters: 1 / 2 },
  { id: "sixteenth", get label() { return translate("n_1_16_semicolcheia"); }, quarters: 1 / 4 },
  { id: "triplet", get label() { return translate("n_1_8t_tercina"); }, quarters: 1 / 3 },
] as const;

export type SubdivisionId = (typeof SUBDIVISIONS)[number]["id"];

export function subdivisionQuarters(id: SubdivisionId): number {
  return SUBDIVISIONS.find((item) => item.id === id)?.quarters ?? 1 / 2;
}

/** Ticks between grid lines. Triplet and sixteenth stay on integer ticks at 192 and 480 PPQ. */
export function stepTicks(resolution: number, id: SubdivisionId): number {
  const ppq = resolution > 0 ? resolution : 480;
  return Math.max(1, Math.round(ppq * subdivisionQuarters(id)));
}

export function quantizeTick(tick: number, step: number): number {
  if (step <= 1) return Math.round(tick);
  return Math.round(tick / step) * step;
}

export function cellKey(lane: string, tick: number): string {
  return `${lane}:${tick}`;
}
