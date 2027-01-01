import { translate } from "../i18n/runtime";
import { unlockMinStarsForMode } from "../engine/consistency";
import type { ExperienceMode } from "../theme/types";
import { lessonSong, piecesInSong } from "./chart";
import { STAR_RULES } from "./stars";
import type { Curriculum, Lesson, LessonCard, StarRating, Unit, UnitCard } from "./types";

export function loadCurriculum(units: readonly Unit[], lessons: readonly Lesson[]): Curriculum {
  const issues = curriculumIssues(units, lessons);
  if (issues.length) throw new Error(issues.join("; "));
  const orderedUnits = [...units].sort((a, b) => a.order - b.order);
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const ordered: Lesson[] = [];
  for (const unit of orderedUnits) {
    for (const id of unit.lessonIds) {
      const lesson = byId.get(id);
      if (lesson) ordered.push(lesson);
    }
  }
  return { units: orderedUnits, lessons: ordered };
}

export function curriculumIssues(units: readonly Unit[], lessons: readonly Lesson[]): string[] {
  const issues: string[] = [];
  const unitIds = new Set<string>();
  const lessonIds = new Set<string>();
  for (const unit of units) {
    if (unitIds.has(unit.id)) issues.push(translate("unidade_duplicada", { v0: unit.id }));
    unitIds.add(unit.id);
    if (!unit.title.trim()) issues.push(translate("unidade_sem_titulo", { v0: unit.id }));
  }
  for (const lesson of lessons) {
    if (lessonIds.has(lesson.id)) issues.push(translate("licao_duplicada", { v0: lesson.id }));
    lessonIds.add(lesson.id);
    issues.push(...lessonIssues(lesson));
  }
  const listed = new Set<string>();
  for (const unit of units) {
    for (const id of unit.lessonIds) {
      const lesson = lessons.find((item) => item.id === id);
      if (!lesson) {
        issues.push(translate("unidade_cita_a_licao_ausente", { v0: unit.id, id }));
        continue;
      }
      if (lesson.unitId !== unit.id) issues.push(translate("licao_esta_na_unidade_mas_diz", { id, v1: unit.id, v2: lesson.unitId }));
      listed.add(id);
    }
  }
  for (const lesson of lessons) {
    if (!listed.has(lesson.id)) issues.push(translate("licao_nao_entra_em_nenhuma_unidade", { v0: lesson.id }));
    for (const req of lesson.requires) {
      if (!lessonIds.has(req)) issues.push(translate("licao_exige_a_licao_ausente", { v0: lesson.id, req }));
    }
  }
  if (cycles(lessons)) issues.push(translate("ciclo_nas_exigencias_das_licoes"));
  return issues;
}

export function lessonById(catalog: Curriculum, id: string): Lesson | undefined {
  return catalog.lessons.find((lesson) => lesson.id === id);
}

export function unitById(catalog: Curriculum, id: string): Unit | undefined {
  return catalog.units.find((unit) => unit.id === id);
}

export function isPassed(
  lesson: Lesson,
  stars: number,
  experienceMode?: ExperienceMode,
): boolean {
  const required = experienceMode ? unlockMinStarsForMode(experienceMode) : lesson.goal.minStars;
  return stars >= required;
}

export function isUnitComplete(
  catalog: Curriculum,
  unit: Unit,
  stars: Readonly<Record<string, number>>,
  experienceMode?: ExperienceMode,
): boolean {
  return unit.lessonIds.every((id) => {
    const lesson = lessonById(catalog, id);
    return lesson != null && isPassed(lesson, stars[id] ?? 0, experienceMode);
  });
}

export function isUnitUnlocked(
  catalog: Curriculum,
  unitId: string,
  stars: Readonly<Record<string, number>>,
  experienceMode?: ExperienceMode,
): boolean {
  const index = catalog.units.findIndex((unit) => unit.id === unitId);
  if (index <= 0) return index === 0;
  const previous = catalog.units[index - 1];
  return previous != null && isUnitComplete(catalog, previous, stars, experienceMode);
}

export function isLessonUnlocked(
  catalog: Curriculum,
  lessonId: string,
  stars: Readonly<Record<string, number>>,
  experienceMode?: ExperienceMode,
): boolean {
  const lesson = lessonById(catalog, lessonId);
  if (!lesson || !isUnitUnlocked(catalog, lesson.unitId, stars, experienceMode)) return false;
  return lesson.requires.every((id) => {
    const required = lessonById(catalog, id);
    return required != null && isPassed(required, stars[id] ?? 0, experienceMode);
  });
}

export function unlockedUnitIds(
  catalog: Curriculum,
  stars: Readonly<Record<string, number>>,
  experienceMode?: ExperienceMode,
): string[] {
  return catalog.units
    .filter((unit) => isUnitUnlocked(catalog, unit.id, stars, experienceMode))
    .map((unit) => unit.id);
}

export function unitCards(
  catalog: Curriculum,
  stars: Readonly<Record<string, number>>,
  experienceMode?: ExperienceMode,
): UnitCard[] {
  return catalog.units.map((unit) => {
    const lessons = unit.lessonIds
      .map((id) => lessonCard(catalog, id, stars, experienceMode))
      .filter((card): card is LessonCard => card != null);
    return {
      unit,
      unlocked: isUnitUnlocked(catalog, unit.id, stars, experienceMode),
      complete: isUnitComplete(catalog, unit, stars, experienceMode),
      lessons,
    };
  });
}

function lessonCard(
  catalog: Curriculum,
  id: string,
  stars: Readonly<Record<string, number>>,
  experienceMode?: ExperienceMode,
): LessonCard | null {
  const lesson = lessonById(catalog, id);
  if (!lesson) return null;
  const earned = clampStars(stars[id] ?? 0);
  return {
    lesson,
    unlocked: isLessonUnlocked(catalog, id, stars, experienceMode),
    stars: earned,
    passed: isPassed(lesson, earned, experienceMode),
  };
}

function clampStars(value: number): StarRating {
  if (value >= 3) return 3;
  if (value >= 2) return 2;
  if (value >= 1) return 1;
  return 0;
}

function lessonIssues(lesson: Lesson): string[] {
  const issues: string[] = [];
  if (!lesson.title.trim()) issues.push(translate("licao_sem_titulo", { v0: lesson.id }));
  if (!lesson.badge.trim()) issues.push(translate("licao_medalha_vazia", { v0: lesson.id }));
  if (!Number.isInteger(lesson.bars) || lesson.bars < 1 || lesson.bars > 16) {
    issues.push(translate("licao_compassos_fora_de_1_16", { v0: lesson.id }));
  }
  if (!Number.isInteger(lesson.bpmMin) || !Number.isInteger(lesson.bpmTarget) || lesson.bpmMin < 40 || lesson.bpmTarget > 200) {
    issues.push(translate("licao_bpm_fora_de_40_200", { v0: lesson.id }));
  }
  if (lesson.meter) {
    const [numerator, denominator] = lesson.meter;
    if (!(numerator > 0) || !(denominator > 0)) issues.push(translate("licao_metrica_invalida", { v0: lesson.id }));
  }
  if (lesson.bpmMin > lesson.bpmTarget) issues.push(translate("licao_bpm_minimo_maior_que_o_alvo", { v0: lesson.id }));
  if (lesson.goal.minAccuracy !== STAR_RULES[lesson.goal.minStars]) {
    issues.push(translate("licao_acerto_minimo_nao_combina_com_as_estrelas", { v0: lesson.id }));
  }
  if (lesson.goal.passesAtTarget < 1) issues.push(translate("licao_passes_no_tempo_alvo_invalidos", { v0: lesson.id }));
  if (lesson.chart.kind === "pattern" && lesson.chart.layers.length === 0) {
    issues.push(translate("licao_padrao_vazio", { v0: lesson.id }));
  }
  if (issues.length) return issues;
  try {
    const song = lessonSong(lesson);
    const pieces = piecesInSong(song);
    if (song.notes.length === 0) issues.push(translate("licao_partitura_sem_notas", { v0: lesson.id }));
    if (pieces.join(",") !== lesson.pieces.join(",")) {
      issues.push(translate("licao_pecas_diferentes_da_partitura", { v0: lesson.id, v1: lesson.pieces.join(","), v2: pieces.join(",") }));
    }
  } catch (error) {
    issues.push(translate("licao_3", { v0: lesson.id, v1: error instanceof Error ? error.message : translate("partitura_invalida") }));
  }
  return issues;
}

function cycles(lessons: readonly Lesson[]): boolean {
  const byId = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  const state = new Map<string, 0 | 1 | 2>();
  const visit = (id: string): boolean => {
    const mark = state.get(id) ?? 0;
    if (mark === 1) return true;
    if (mark === 2) return false;
    state.set(id, 1);
    for (const req of byId.get(id)?.requires ?? []) {
      if (visit(req)) return true;
    }
    state.set(id, 2);
    return false;
  };
  return lessons.some((lesson) => visit(lesson.id));
}
