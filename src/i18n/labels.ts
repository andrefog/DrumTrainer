import type { ExerciseLevel } from "../train/library/build";
import type { TendencyLabel, TimingLabel } from "../judge/scoring";
import type { RoadmapDifficultyLabel } from "../learn/ui/roadmap/roadmapModel";
import { translate } from "./runtime";

/** Canonical exercise levels stay Portuguese IDs; the UI shows the active language. */
export function exerciseLevelLabel(level: ExerciseLevel | "all"): string {
  if (level === "all") return translate("todas_as_dificuldades");
  if (level === "Fácil") return translate("facil");
  if (level === "Médio") return translate("medio");
  return translate("dificil");
}

export function timingLabelText(label: TimingLabel | string): string {
  if (label === "Correndo") return translate("correndo");
  if (label === "Atrasando") return translate("atrasando");
  if (label === "No tempo") return translate("no_tempo_2");
  if (label === "Sem batidas") return translate("sem_batidas");
  return label;
}

export function tendencyLabelText(label: TendencyLabel | string): string {
  if (label === "adiantado") return translate("adiantado");
  if (label === "atrasado") return translate("atrasado");
  if (label === "no tempo") return translate("no_tempo");
  if (label === "sem batidas") return translate("sem_batidas_2");
  return label;
}

export function roadmapDifficultyLabel(label: RoadmapDifficultyLabel | string): string {
  if (label === "Fundamental") return translate("fundamental");
  if (label === "Intermediário") return translate("intermediario");
  if (label === "Avançado") return translate("avancado");
  return label;
}
