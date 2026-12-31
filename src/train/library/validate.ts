import { translate } from "../../i18n/runtime";
import { PIECE_ORDER } from "../../pieces/mapping";
import { quartersPerBar } from "../../song/time";
import type { Exercise } from "./build";

/** Problems that would keep an exercise off the highway. Empty means it can play. */
export function exerciseProblems(exercise: Exercise): string[] {
  const problems: string[] = [];
  const score = exercise.score;
  const quarters = quartersPerBar(exercise.meter[0], exercise.meter[1]);
  const known = new Set<string>(PIECE_ORDER);
  if (score.version !== 1) problems.push(translate("version", { v0: exercise.id }));
  if (!(score.bpm > 0)) problems.push(translate("bpm_8", { v0: exercise.id }));
  if (score.timeSignature[0] !== quarters || score.timeSignature[1] !== 4) {
    problems.push(translate("meter", { v0: exercise.id }));
  }
  if (score.notes.length === 0) problems.push(translate("empty", { v0: exercise.id }));
  const span = score.sections.reduce((max, section) => Math.max(max, section.startBar + section.barCount), 0);
  for (const note of score.notes) {
    if (!known.has(note.piece)) problems.push(translate("piece", { v0: exercise.id, v1: note.piece }));
    if (!(note.t >= 0) || note.t >= quarters - 1e-9) problems.push(`${exercise.id}: t ${note.t}`);
    if (note.bar < 0 || note.bar >= span) problems.push(translate("bar", { v0: exercise.id, v1: note.bar }));
  }
  return problems;
}
