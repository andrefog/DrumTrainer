import type { NoteDynamic } from "../types/score";
import type { JudgeDifficultyId } from "./difficulty";

/** Profile override for imported ghost notes. Internal ids stay untranslated. */
export type GhostNotesPref = "auto" | "optional" | "required" | "hide";

export const GHOST_NOTES_PREFS: readonly GhostNotesPref[] = ["auto", "optional", "required", "hide"];

export const DEFAULT_GHOST_NOTES_PREF: GhostNotesPref = "auto";

export function isGhostNotesPref(value: unknown): value is GhostNotesPref {
  return value === "auto" || value === "optional" || value === "required" || value === "hide";
}

export function parseGhostNotesPref(value: unknown, fallback: GhostNotesPref = DEFAULT_GHOST_NOTES_PREF): GhostNotesPref {
  return isGhostNotesPref(value) ? value : fallback;
}

/** Beginner levels treat ghosts as optional unless the profile overrides that. */
export function defaultGhostsOptionalForDifficulty(difficulty: JudgeDifficultyId): boolean {
  return difficulty === "mamae" || difficulty === "ninguem";
}

export function ghostsAreHidden(pref: GhostNotesPref): boolean {
  return pref === "hide";
}

/**
 * Resolve whether a missed ghost is ignored.
 * `auto` follows the real judge strictness (`mamae`/`ninguem` optional, `baqueta`/`estepario` required).
 */
export function ghostsAreOptional(difficulty: JudgeDifficultyId, pref: GhostNotesPref): boolean {
  if (pref === "optional" || pref === "hide") return true;
  if (pref === "required") return false;
  return defaultGhostsOptionalForDifficulty(difficulty);
}

export function isGhostDynamic(dynamic: NoteDynamic | undefined): boolean {
  return dynamic === "ghost";
}

export function isOptionalGhostNote(
  dynamic: NoteDynamic | undefined,
  difficulty: JudgeDifficultyId,
  pref: GhostNotesPref,
): boolean {
  return isGhostDynamic(dynamic) && ghostsAreOptional(difficulty, pref);
}

/** Drop hidden ghosts before highway, staff, and judgment. Other notes stay unchanged. */
export function filterHiddenGhostNotes<T extends { dynamic?: NoteDynamic }>(
  notes: readonly T[],
  pref: GhostNotesPref,
): T[] {
  if (!ghostsAreHidden(pref)) return notes.slice();
  return notes.filter((note) => note.dynamic !== "ghost");
}

export function scoreWithoutHiddenGhosts<T extends { notes: readonly { dynamic?: NoteDynamic }[] }>(
  score: T,
  pref: GhostNotesPref,
): T {
  if (!ghostsAreHidden(pref)) return score;
  return { ...score, notes: filterHiddenGhostNotes(score.notes, pref) };
}
