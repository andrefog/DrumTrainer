import { defineLiveText } from "../i18n/liveText";
import { translate } from "../i18n/runtime";
import { STAR_RULES } from "./stars";
import { lessonSong, piecesInSong } from "./chart";
import { getEnchorPegadaOverride } from "./enchorPegadas";
import { chartFromExercises } from "./fromExercise";
import type { GoalCriteria, Lesson, LessonChart, LessonMeter, Unit } from "./types";

export type LessonDraft = {
  id: string;
  title: string;
  description: string;
  badge: string;
  bpmMin: number;
  bpmTarget: number;
  bars?: number;
  meter?: LessonMeter;
  pegada?: boolean;
  stickerId?: string | null;
  chart?: LessonChart;
  from?: string | readonly string[];
  callAndResponse?: boolean;
  requires?: readonly string[];
  minStars?: 1 | 2 | 3;
  passesAtTarget?: number;
  targetLaps?: Lesson["targetLaps"];
};

export function goal(minStars: 1 | 2 | 3, passesAtTarget = 1): GoalCriteria {
  return { minStars, minAccuracy: STAR_RULES[minStars], passesAtTarget };
}

export function defineLesson(unitId: string, draft: LessonDraft, previousId: string | null): Lesson {
  const enchor = draft.pegada ? getEnchorPegadaOverride(draft.id) : null;
  const built = !enchor && draft.from ? chartFromExercises(Array.isArray(draft.from) ? draft.from : [draft.from]) : null;
  const chart = enchor?.chart ?? draft.chart ?? built?.chart;
  if (!chart) throw new Error(translate("licao_sem_partitura", { v0: draft.id }));
  const meter = enchor?.meter ?? draft.meter ?? built?.meter;
  const lesson: Lesson = {
    id: draft.id,
    unitId,
    title: "",
    description: "",
    badge: draft.badge,
    stickerId: draft.stickerId ?? null,
    pieces: [],
    bpmMin: enchor?.bpmMin ?? draft.bpmMin,
    bpmTarget: enchor?.bpmTarget ?? draft.bpmTarget,
    bars: enchor?.bars ?? draft.bars ?? built?.bars ?? 2,
    chart,
    goal: goal(draft.minStars ?? 2, draft.passesAtTarget ?? 1),
    callAndResponse: draft.callAndResponse ?? true,
    requires: draft.requires ?? (previousId ? [previousId] : []),
    targetLaps: draft.targetLaps ?? { kids: 4, adult: 12 },
  };
  // Draft titles are often getters. Copying the value here would freeze the locale
  // that was active when the curriculum module first loaded.
  defineLiveText(lesson, "title", () => draft.title);
  defineLiveText(lesson, "description", () => draft.description);
  if (meter) lesson.meter = meter;
  if (draft.pegada) lesson.pegada = true;
  lesson.pieces = piecesInSong(lessonSong(lesson));
  return lesson;
}

export function defineModule(
  unit: Omit<Unit, "lessonIds">,
  drafts: readonly LessonDraft[],
): { unit: Unit; lessons: Lesson[] } {
  const lessons: Lesson[] = [];
  let previous: string | null = null;
  for (const draft of drafts) {
    const lesson = defineLesson(unit.id, draft, previous);
    lessons.push(lesson);
    previous = lesson.id;
  }
  const builtUnit: Unit = {
    id: unit.id,
    title: "",
    description: "",
    order: unit.order,
    lessonIds: lessons.map((lesson) => lesson.id),
    unlockStickerId: unit.unlockStickerId,
  };
  defineLiveText(builtUnit, "title", () => unit.title);
  defineLiveText(builtUnit, "description", () => unit.description);
  return {
    unit: builtUnit,
    lessons,
  };
}
