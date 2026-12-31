import { translate } from "../../../i18n/runtime";
import {
  evaluateLessonConsistency,
  resolveTargetLaps,
  type LessonConsistencyEvaluation,
} from "../../../engine/consistency";
import { PIECES } from "../../../pieces/mapping";
import { laneToPiece } from "../../../song/lanes";
import type { ExperienceMode } from "../../../theme/types";
import type { PieceId } from "../../../types/score";
import { lessonMeter, lessonSong, meterLabel } from "../../chart";
import { barWidthTicks } from "../../../editor/meter";
import { quartersPerBar } from "../../../song/time";
import { STICKERS, stickerById } from "../../copy";
import { isMastered, isoDay, type LessonProgress } from "../../progress";
import type { Curriculum, Lesson, StarRating, UnitCard } from "../../types";

export type RoadmapNodeStatus = "completed" | "active" | "locked";
export type RoadmapCheckpointStatus = "completed" | "available" | "locked";
export type RoadmapRewardKind = "chest" | "medal" | "trophy";
export type RoadmapDifficultyLabel = "Fundamental" | "Intermediário" | "Avançado";
export type RoadmapEmblemKind = "hex" | "target" | "shield" | "wave" | "diamond" | "pulse";
export type RoadAnchorPhase = "peak" | "valley";

export type RoadAnchor = {
  readonly id: string;
  readonly kind: "lesson" | "checkpoint";
  readonly unitIndex: number;
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly phase: RoadAnchorPhase;
};

export type RoadCubicSegment = {
  readonly p0: { readonly x: number; readonly y: number };
  readonly p1: { readonly x: number; readonly y: number };
  readonly p2: { readonly x: number; readonly y: number };
  readonly p3: { readonly x: number; readonly y: number };
};

export type RoadmapPatternNote = {
  /** 0-based subdivision index within a 4/4 bar (0..stepsPerBar-1). */
  step: number;
  pieceId: PieceId;
  velocity: number;
  accent: boolean;
};

export type RoadmapLessonNode = {
  kind: "lesson";
  id: string;
  code: string;
  unitId: string;
  unitIndex: number;
  orderInUnit: number;
  title: string;
  description: string;
  badge: string;
  stickerId: string | null;
  pieces: readonly PieceId[];
  bpmMin: number;
  bpmTarget: number;
  bars: number;
  meterLabel: string;
  pegada: boolean;
  targetLaps: number;
  minStars: 1 | 2 | 3;
  minAccuracy: number;
  passesAtTarget: number;
  unlocked: boolean;
  passed: boolean;
  mastered: boolean;
  stars: StarRating;
  /** True only when multi-session consistency criteria ("Afiado" / Platina) are met. */
  platinum: boolean;
  /** Alias for `consistency.isSharp` (pulsing Afiado mastery badge). */
  sharp: boolean;
  /** True when the player dropped below mastery after reaching Afiado ("Enferrujou — revise!"). */
  needsReview: boolean;
  consistency: LessonConsistencyEvaluation;
  bestAccuracy: number;
  attempts: number;
  passes: number;
  targetPasses: number;
  bestBpm: number;
  lastBpm: number;
  status: RoadmapNodeStatus;
  difficulty: RoadmapDifficultyLabel;
  pattern: readonly RoadmapPatternNote[];
  stepsPerBar: number;
  /** Layout coordinates for kids board (S-curve) and adult board (Bezier). */
  kidsX: number;
  kidsY: number;
  kidsPhase: RoadAnchorPhase;
  adultX: number;
  adultY: number;
  adultPhase: RoadAnchorPhase;
};

export type RoadmapCheckpointNode = {
  kind: "checkpoint";
  id: string;
  code: string;
  unitId: string;
  unitIndex: number;
  title: string;
  kidsTitle: string;
  kidsSubtitle: string;
  adultTitle: string;
  adultFocus: string;
  rewardKind: RoadmapRewardKind;
  stickerId: string | null;
  stickerName: string | null;
  status: RoadmapCheckpointStatus;
  unlocked: boolean;
  completed: boolean;
  /** Last lesson in the unit, used as practical target when opening an available checkpoint. */
  targetLessonId: string | null;
  kidsX: number;
  kidsY: number;
  kidsPhase: RoadAnchorPhase;
  adultX: number;
  adultY: number;
  adultPhase: RoadAnchorPhase;
};

export type RoadmapBoardItem = RoadmapLessonNode | RoadmapCheckpointNode;

export type RoadmapChapter = {
  id: string;
  order: number;
  code: string;
  pillLabel: string;
  kidsPillLabel: string;
  title: string;
  description: string;
  unlocked: boolean;
  complete: boolean;
  completedCount: number;
  totalCount: number;
  progressPct: number;
  starsEarned: number;
  starsPossible: number;
  lessons: RoadmapLessonNode[];
  checkpoint: RoadmapCheckpointNode;
  kidsXStart: number;
  kidsXEnd: number;
  adultXStart: number;
  adultXEnd: number;
};

export type RoadmapMedal = {
  lessonId: string;
  unitId: string;
  unitOrder: number;
  title: string;
  description: string;
  badge: string;
  stars: StarRating;
  platinum: boolean;
  earned: boolean;
  unlocked: boolean;
};

export type RoadmapSticker = {
  id: string;
  name: string;
  line: string;
  tag: string;
  owned: boolean;
};

export type RoadmapAchievement = {
  id: string;
  title: string;
  condition: string;
  accent: string;
  emblem: RoadmapEmblemKind;
  unlocked: boolean;
  current: number;
  max: number;
  earnedLabel?: string;
};

export type RoadmapVoiceMastery = {
  pieceId: PieceId;
  label: string;
  shortLabel: string;
  color: string;
  completedCount: number;
  totalCount: number;
  pct: number;
};

export type RoadmapWeekDay = {
  isoDate: string;
  label: string;
  practiced: boolean;
  isToday: boolean;
};

export type RoadmapLessonStatRow = {
  lessonId: string;
  code: string;
  title: string;
  unitTitle: string;
  bpmTarget: number;
  bestBpm: number;
  lastBpm: number;
  bestAccuracy: number;
  consistencyAvgPercent: number;
  avgJitterMs: number;
  completedRunsCount: number;
  minRunsForMastery: number;
  attempts: number;
  passes: number;
  stars: StarRating;
  platinum: boolean;
  sharp: boolean;
  needsReview: boolean;
  passed: boolean;
  mastered: boolean;
};

export type RoadmapStats = {
  completedLessons: number;
  totalLessons: number;
  masteredLessons: number;
  totalStars: number;
  maxStars: number;
  platinumCount: number;
  avgAccuracy: number;
  bestAccuracy: number;
  totalAttempts: number;
  totalPasses: number;
  streakDays: number;
  practicedToday: boolean;
  totalPracticeDays: number;
  levelNumber: number;
  levelLabel: string;
  levelProgressPct: number;
  voiceMastery: RoadmapVoiceMastery[];
  weeklyActivity: RoadmapWeekDay[];
  practicedRows: RoadmapLessonStatRow[];
};

export type RoadmapModel = {
  profileName: string;
  profileInitials: string;
  chapters: RoadmapChapter[];
  lessons: RoadmapLessonNode[];
  boardItems: RoadmapBoardItem[];
  /** Ordered single-source-of-truth pixel anchors for the Kids S-curve road & nodes. */
  kidsAnchors: RoadAnchor[];
  /** Ordered single-source-of-truth pixel anchors for the Adult Bezier road & nodes. */
  adultAnchors: RoadAnchor[];
  kidsStageWidth: number;
  kidsStageHeight: number;
  adultStageWidth: number;
  adultStageHeight: number;
  activeLessonId: string | null;
  activeBoardIndex: number;
  nextLesson: RoadmapLessonNode | null;
  medals: RoadmapMedal[];
  stickers: RoadmapSticker[];
  achievements: RoadmapAchievement[];
  stats: RoadmapStats;
};

export type BuildRoadmapInput = {
  catalog: Curriculum;
  cards: readonly UnitCard[];
  lessonProgress: Readonly<Record<string, LessonProgress>>;
  profileName: string;
  experienceMode?: ExperienceMode;
  streak: { streak: number; practicedToday: boolean; totalDays: number };
  practiceDays: readonly string[];
  ownedStickers: readonly string[];
  todayIso?: string;
};

export const KIDS_STAGE_HEIGHT = 500;
export const ADULT_STAGE_HEIGHT = 480;

const KIDS_NODE_STEP_X = 248;
const KIDS_CHAPTER_GAP = 86;
const KIDS_START_X = 185;
export const KIDS_PEAK_Y = 196;
export const KIDS_VALLEY_Y = 328;

const ADULT_NODE_STEP_X = 304;
const ADULT_CHECKPOINT_GAP = 258;
const ADULT_CHAPTER_GAP = 104;
const ADULT_START_X = 195;
export const ADULT_PEAK_Y = 216;
export const ADULT_VALLEY_Y = 326;

const PIECE_SHORT_LABEL: Record<PieceId, string> = {
  kick: "BM",
  snare: "CX",
  hihat_closed: "CH",
  hihat_open: "CA",
  hihat_pedal: "CP",
  tom_high: "T1",
  tom_mid: "T2",
  tom_floor: "SR",
  ride: "RD",
  crash: "CR",
};

const STICKER_TAG_KEYS: Record<string, string> = {
  [STICKERS.caixa.id]: "capitulo_1",
  [STICKERS.colcheias.id]: "capitulo_1",
  [STICKERS.pausas.id]: "capitulo_1",
  [STICKERS.acentos.id]: "capitulo_1",
  [STICKERS.bumbo.id]: "capitulo_2",
  [STICKERS.juntos.id]: "capitulo_2",
  [STICKERS.unitHats.id]: "capitulo_3",
  [STICKERS.chimbal.id]: "capitulo_3",
  [STICKERS.rock.id]: "capitulo_3",
  [STICKERS.unitFills.id]: "modulo_2",
  [STICKERS.toms.id]: "modulo_2",
  [STICKERS.crash.id]: "modulo_2",
  [STICKERS.unitSixteenths.id]: "modulo_3",
  [STICKERS.unitDynamics.id]: "modulo_4",
  [STICKERS.unitStyles.id]: "modulo_5",
  [STICKERS.unitRudiments.id]: "modulo_6",
  [STICKERS.unitIndependence.id]: "modulo_7",
  [STICKERS.unitAdvanced.id]: "modulo_8",
  [STICKERS.threeStars.id]: "excelencia",
  [STICKERS.streak3.id]: "sequencia",
  [STICKERS.streak7.id]: "sequencia",
};

const WEEKDAY_LABEL_KEYS = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"] as const;

/** Extract a representative 1-bar drum pattern from any real Lesson chart. */
export function extractLessonPreviewPattern(lesson: Lesson): {
  notes: RoadmapPatternNote[];
  stepsPerBar: number;
} {
  try {
    const song = lessonSong(lesson, lesson.bpmTarget);
    if (!song.notes.length) return { notes: [], stepsPerBar: 8 };
    const resolution = Math.max(1, song.resolution);
    const barTicks = Math.max(1, barWidthTicks(song));
    const meter = song.timeSignatures[0] ?? { numerator: 4, denominator: 4 };
    const quarters = quartersPerBar(meter.numerator, meter.denominator);

    // Group notes by 0-based bar index so we can pick the most musically informative bar
    // (for instance, bar 2 in c4-virada where the tom fill happens, or bar 0 otherwise).
    const byBar = new Map<number, typeof song.notes>();
    for (const note of song.notes) {
      const tick = note.tick ?? 0;
      const bar = Math.floor(tick / barTicks);
      const list = byBar.get(bar);
      if (list) list.push(note);
      else byBar.set(bar, [note]);
    }

    let chosenBar = byBar.get(0) ?? [...byBar.values()][0] ?? [];
    if (byBar.size > 1) {
      let bestScore = -1;
      for (const [barIdx, list] of byBar.entries()) {
        const distinctPieces = new Set(list.map((n) => laneToPiece(n.lane, n.flags))).size;
        // Prefer bars with richer piece diversity; break ties by earlier bar
        const score = distinctPieces * 100 + list.length - barIdx * 0.1;
        if (score > bestScore) {
          bestScore = score;
          chosenBar = list;
        }
      }
    }

    // Detect if 16th-note resolution is needed
    let needsSixteenths = false;
    for (const note of chosenBar) {
      const localTick = (note.tick ?? 0) % barTicks;
      const eighthPos = (localTick / resolution) * 2;
      if (Math.abs(eighthPos - Math.round(eighthPos)) > 0.15) {
        needsSixteenths = true;
        break;
      }
    }
    const eighths = Math.max(1, Math.round(quarters * 2));
    const sixteenths = Math.max(1, Math.round(quarters * 4));
    const stepsPerBar = needsSixteenths ? sixteenths : eighths;
    const dedup = new Map<string, RoadmapPatternNote>();

    for (const note of chosenBar) {
      const localTick = (note.tick ?? 0) % barTicks;
      const rawStep = (localTick / barTicks) * stepsPerBar;
      const step = Math.min(stepsPerBar - 1, Math.max(0, Math.round(rawStep)));
      const pieceId = laneToPiece(note.lane, note.flags);
      const key = `${step}:${pieceId}`;
      const existing = dedup.get(key);
      const accent = note.velocity >= 118;
      if (!existing || note.velocity > existing.velocity) {
        dedup.set(key, { step, pieceId, velocity: note.velocity, accent });
      }
    }

    const notes = [...dedup.values()].sort((a, b) => a.step - b.step || a.pieceId.localeCompare(b.pieceId));
    return { notes, stepsPerBar };
  } catch {
    return { notes: [], stepsPerBar: 8 };
  }
}

export function computeCheckpointStatus(
  unitComplete: boolean,
  unitUnlocked: boolean,
): RoadmapCheckpointStatus {
  if (unitComplete) return "completed";
  if (unitUnlocked) return "available";
  return "locked";
}

export function computeProfileInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "DT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function computeWeeklyActivity(
  practiceDays: readonly string[],
  todayIso: string,
): RoadmapWeekDay[] {
  const known = new Set(practiceDays);
  const [y, m, d] = todayIso.split("-").map(Number);
  const today = new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1);
  // Monday = 0 .. Sunday = 6
  const mondayOffset = (today.getDay() + 6) % 7;
  const monday = new Date(today);
  monday.setDate(today.getDate() - mondayOffset);

  return WEEKDAY_LABEL_KEYS.map((labelKey, idx) => {
    const day = new Date(monday);
    day.setDate(monday.getDate() + idx);
    const iso = isoDay(day);
    return {
      isoDate: iso,
      label: translate(labelKey),
      practiced: known.has(iso),
      isToday: iso === todayIso,
    };
  });
}

export type RoadAnchorBlueprintItem = {
  readonly id: string;
  readonly kind: "lesson" | "checkpoint";
  readonly unitIndex: number;
  readonly isLastLessonInUnit: boolean;
};

export type RoadAnchorLayoutConfig = {
  readonly startX: number;
  readonly nodeStepX: number;
  readonly checkpointGapX: number;
  readonly chapterGapX: number;
  readonly peakY: number;
  readonly valleyY: number;
};

/**
 * Single Source of Truth ("Anchors First") generator.
 * Produces the ordered pixel coordinates `{ id, kind, x, y, phase }` used identically
 * by both the SVG road path and every absolutely positioned lesson/checkpoint node.
 */
export function generateRoadAnchors(
  items: readonly RoadAnchorBlueprintItem[],
  config: RoadAnchorLayoutConfig,
): RoadAnchor[] {
  const anchors: RoadAnchor[] = [];
  let cursorX = config.startX;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const phase: RoadAnchorPhase = i % 2 === 0 ? "peak" : "valley";
    const y = phase === "peak" ? config.peakY : config.valleyY;
    anchors.push({
      id: item.id,
      kind: item.kind,
      unitIndex: item.unitIndex,
      index: i,
      x: cursorX,
      y,
      phase,
    });

    if (item.kind === "checkpoint") {
      cursorX += config.checkpointGapX + config.chapterGapX;
    } else if (item.isLastLessonInUnit) {
      cursorX += config.checkpointGapX;
    } else {
      cursorX += config.nodeStepX;
    }
  }

  return anchors;
}

/**
 * Builds the exact cubic Bézier segments connecting consecutive road anchors
 * with horizontal tangents (`C midX,y0 midX,y1 x1,y1`), guaranteeing that every
 * segment begins at `anchors[i]` (`t=0`) and ends at `anchors[i+1]` (`t=1`).
 */
export function buildAnchoredRoadSegments(
  anchors: readonly { readonly x: number; readonly y: number }[],
): RoadCubicSegment[] {
  if (anchors.length < 2) return [];
  const segments: RoadCubicSegment[] = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    const midX = (a.x + b.x) / 2;
    segments.push({
      p0: { x: a.x, y: a.y },
      p1: { x: midX, y: a.y },
      p2: { x: midX, y: b.y },
      p3: { x: b.x, y: b.y },
    });
  }
  return segments;
}

/** Evaluates a cubic Bézier segment at parameter `t ∈ [0, 1]`. */
export function evaluateCubicBezier(
  segment: RoadCubicSegment,
  t: number,
): { x: number; y: number } {
  const u = 1 - t;
  const u2 = u * u;
  const u3 = u2 * u;
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      u3 * segment.p0.x +
      3 * u2 * t * segment.p1.x +
      3 * u * t2 * segment.p2.x +
      t3 * segment.p3.x,
    y:
      u3 * segment.p0.y +
      3 * u2 * t * segment.p1.y +
      3 * u * t2 * segment.p2.y +
      t3 * segment.p3.y,
  };
}

/**
 * Generates the SVG `<path d="...">` passing strictly through every `(anchor.x, anchor.y)`
 * with smooth horizontal-tangent cubic Béziers, optionally extending clean horizontal
 * entry/exit tails outside the extremities without altering any internal anchor.
 */
export function buildAnchoredRoadPath(
  anchors: readonly { readonly x: number; readonly y: number }[],
  options?: { readonly leadInPx?: number; readonly leadOutPx?: number },
): string {
  if (anchors.length === 0) return "";
  const leadInPx = Math.max(0, options?.leadInPx ?? 0);
  const leadOutPx = Math.max(0, options?.leadOutPx ?? 0);
  const first = anchors[0];
  const last = anchors[anchors.length - 1];

  let d =
    leadInPx > 0
      ? `M ${Math.max(0, first.x - leadInPx)} ${first.y} L ${first.x} ${first.y}`
      : `M ${first.x} ${first.y}`;

  for (const seg of buildAnchoredRoadSegments(anchors)) {
    d += ` C ${seg.p1.x} ${seg.p1.y}, ${seg.p2.x} ${seg.p2.y}, ${seg.p3.x} ${seg.p3.y}`;
  }

  if (leadOutPx > 0 && anchors.length >= 1) {
    d += ` L ${last.x + leadOutPx} ${last.y}`;
  }

  return d;
}

export function buildSmoothSCurve(points: readonly { x: number; y: number }[]): string {
  if (points.length < 2) return "";
  return buildAnchoredRoadPath(points);
}

export function buildCubicBezierSegment(
  a: { x: number; y: number },
  b: { x: number; y: number },
): string {
  const dx = Math.max(64, (b.x - a.x) * 0.46);
  return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
}

export function shortPieceLabel(pieceId: PieceId): string {
  return PIECE_SHORT_LABEL[pieceId] ?? pieceId.slice(0, 2).toUpperCase();
}

export function buildRoadmapModel(input: BuildRoadmapInput): RoadmapModel {
  const { catalog, cards, lessonProgress, profileName, streak, practiceDays, ownedStickers } = input;
  const experienceMode: ExperienceMode = input.experienceMode ?? "adult";
  const todayIso = input.todayIso ?? isoDay(new Date());
  const ownedSet = new Set(ownedStickers);

  // Identify the first unlocked lesson that has not been passed yet
  let activeLessonId: string | null = null;
  for (const card of cards) {
    for (const lc of card.lessons) {
      if (lc.unlocked && !lc.passed) {
        activeLessonId = lc.lesson.id;
        break;
      }
    }
    if (activeLessonId) break;
  }

  const blueprint: RoadAnchorBlueprintItem[] = [];
  cards.forEach((unitCard, unitIndex) => {
    const lessonCount = unitCard.lessons.length;
    unitCard.lessons.forEach((lc, orderInUnit) => {
      blueprint.push({
        id: lc.lesson.id,
        kind: "lesson",
        unitIndex,
        isLastLessonInUnit: orderInUnit === lessonCount - 1,
      });
    });
    blueprint.push({
      id: `checkpoint-${unitCard.unit.id}`,
      kind: "checkpoint",
      unitIndex,
      isLastLessonInUnit: false,
    });
  });

  const kidsAnchors = generateRoadAnchors(blueprint, {
    startX: KIDS_START_X,
    nodeStepX: KIDS_NODE_STEP_X,
    checkpointGapX: KIDS_NODE_STEP_X,
    chapterGapX: KIDS_CHAPTER_GAP,
    peakY: KIDS_PEAK_Y,
    valleyY: KIDS_VALLEY_Y,
  });
  const adultAnchors = generateRoadAnchors(blueprint, {
    startX: ADULT_START_X,
    nodeStepX: ADULT_NODE_STEP_X,
    checkpointGapX: ADULT_CHECKPOINT_GAP,
    chapterGapX: ADULT_CHAPTER_GAP,
    peakY: ADULT_PEAK_Y,
    valleyY: ADULT_VALLEY_Y,
  });

  const chapters: RoadmapChapter[] = [];
  const allLessons: RoadmapLessonNode[] = [];
  const boardItems: RoadmapBoardItem[] = [];
  let anchorCursor = 0;

  cards.forEach((unitCard, unitIndex) => {
    const unit = unitCard.unit;
    const isLastUnit = unitIndex === cards.length - 1;
    const nextUnit = cards[unitIndex + 1]?.unit ?? null;
    const unitCode = String(unit.order).padStart(2, "0");

    const chapterFirstAnchorIdx = anchorCursor;
    const chapterLessons: RoadmapLessonNode[] = unitCard.lessons.map((lc, orderInUnit) => {
      const progress = lessonProgress[lc.lesson.id];
      const passed = lc.passed;
      const unlocked = lc.unlocked;
      const consistency = evaluateLessonConsistency(
        progress?.recentRuns ?? [],
        experienceMode,
        Boolean(progress?.everSharp),
      );
      const mastered = isMastered(lc.lesson.id, catalog, progress ?? null, experienceMode);
      const status: RoadmapNodeStatus = passed
        ? "completed"
        : lc.lesson.id === activeLessonId || (unlocked && !passed)
        ? "active"
        : "locked";
      const { notes, stepsPerBar } = extractLessonPreviewPattern(lc.lesson);

      const kidsAnchor = kidsAnchors[anchorCursor]!;
      const adultAnchor = adultAnchors[anchorCursor]!;
      anchorCursor += 1;

      const node: RoadmapLessonNode = {
        kind: "lesson",
        id: lc.lesson.id,
        code: `${unitCode}.${orderInUnit + 1}`,
        unitId: unit.id,
        unitIndex,
        orderInUnit,
        title: lc.lesson.title,
        description: lc.lesson.description,
        badge: lc.lesson.badge,
        stickerId: lc.lesson.stickerId,
        pieces: lc.lesson.pieces,
        bpmMin: lc.lesson.bpmMin,
        bpmTarget: lc.lesson.bpmTarget,
        bars: lc.lesson.bars,
        meterLabel: meterLabel(lessonMeter(lc.lesson)),
        pegada: Boolean(lc.lesson.pegada),
        targetLaps: resolveTargetLaps(lc.lesson, experienceMode),
        minStars: lc.lesson.goal.minStars,
        minAccuracy: lc.lesson.goal.minAccuracy,
        passesAtTarget: lc.lesson.goal.passesAtTarget,
        unlocked,
        passed,
        mastered,
        stars: lc.stars,
        platinum: consistency.isSharp,
        sharp: consistency.isSharp,
        needsReview: consistency.needsReview,
        consistency,
        bestAccuracy: progress?.bestAccuracy ?? 0,
        attempts: progress?.attempts ?? 0,
        passes: progress?.passes ?? 0,
        targetPasses: progress?.targetPasses ?? 0,
        bestBpm: progress?.bestBpm ?? 0,
        lastBpm: progress?.lastBpm ?? 0,
        status,
        difficulty: difficultyFor(unit.order, lc.lesson.pieces.length),
        pattern: notes,
        stepsPerBar,
        kidsX: kidsAnchor.x,
        kidsY: kidsAnchor.y,
        kidsPhase: kidsAnchor.phase,
        adultX: adultAnchor.x,
        adultY: adultAnchor.y,
        adultPhase: adultAnchor.phase,
      };
      allLessons.push(node);
      boardItems.push(node);
      return node;
    });

    // Checkpoint / milestone node at the end of each unit
    const rewardKind: RoadmapRewardKind = isLastUnit ? "trophy" : unitIndex === 0 ? "chest" : "medal";
    const rewardStickerId = nextUnit?.unlockStickerId ?? chapterLessons[chapterLessons.length - 1]?.stickerId ?? null;
    const rewardSticker = rewardStickerId ? stickerById(rewardStickerId) : null;
    const cpStatus = computeCheckpointStatus(unitCard.complete, unitCard.unlocked);
    const cpCode = isLastUnit ? "CERT" : `AV${unit.order}`;

    const kidsCpAnchor = kidsAnchors[anchorCursor]!;
    const adultCpAnchor = adultAnchors[anchorCursor]!;
    anchorCursor += 1;

    const checkpoint: RoadmapCheckpointNode = {
      kind: "checkpoint",
      id: `checkpoint-${unit.id}`,
      code: cpCode,
      unitId: unit.id,
      unitIndex,
      title: isLastUnit ? translate("grande_trofeu_da_bateria") : translate("marco", { v0: unit.title }),
      kidsTitle: isLastUnit
        ? translate("grande_trofeu_da_bateria")
        : rewardKind === "chest"
        ? translate("bau_de_recompensas")
        : translate("medalha", { v0: shortUnitName(unit.title) }),
      kidsSubtitle: unitCard.complete
        ? rewardSticker
          ? translate("adesivo_2", { v0: rewardSticker.name })
          : translate("capitulo_completo")
        : translate("conclua_o_capitulo", { v0: unit.order }),
      adultTitle: isLastUnit ? translate("cert", { v0: unit.title }) : translate("msg_b798cffa", { cpCode, v1: unit.title }),
      adultFocus: unit.description,
      rewardKind,
      stickerId: rewardStickerId,
      stickerName: rewardSticker?.name ?? null,
      status: cpStatus,
      unlocked: cpStatus !== "locked",
      completed: cpStatus === "completed",
      targetLessonId: chapterLessons[chapterLessons.length - 1]?.id ?? null,
      kidsX: kidsCpAnchor.x,
      kidsY: kidsCpAnchor.y,
      kidsPhase: kidsCpAnchor.phase,
      adultX: adultCpAnchor.x,
      adultY: adultCpAnchor.y,
      adultPhase: adultCpAnchor.phase,
    };
    boardItems.push(checkpoint);

    const firstKidsAnchor = kidsAnchors[chapterFirstAnchorIdx] ?? kidsCpAnchor;
    const firstAdultAnchor = adultAnchors[chapterFirstAnchorIdx] ?? adultCpAnchor;
    const nextKidsAnchor = kidsAnchors[anchorCursor] ?? null;
    const nextAdultAnchor = adultAnchors[anchorCursor] ?? null;

    const kidsXStart = unitIndex === 0 ? 0 : Math.round((kidsAnchors[chapterFirstAnchorIdx - 1]!.x + firstKidsAnchor.x) / 2);
    const adultXStart = unitIndex === 0 ? 0 : Math.round((adultAnchors[chapterFirstAnchorIdx - 1]!.x + firstAdultAnchor.x) / 2);
    const kidsXEnd = isLastUnit
      ? kidsCpAnchor.x + 210
      : Math.round((kidsCpAnchor.x + (nextKidsAnchor?.x ?? kidsCpAnchor.x + KIDS_NODE_STEP_X)) / 2);
    const adultXEnd = isLastUnit
      ? adultCpAnchor.x + 210
      : Math.round((adultCpAnchor.x + (nextAdultAnchor?.x ?? adultCpAnchor.x + ADULT_CHECKPOINT_GAP)) / 2);

    const completedCount = chapterLessons.filter((l) => l.passed).length;
    const totalCount = chapterLessons.length;
    const starsEarned = chapterLessons.reduce((sum, l) => sum + l.stars, 0);
    const starsPossible = totalCount * 3;

    chapters.push({
      id: unit.id,
      order: unit.order,
      code: unitCode,
      pillLabel: translate("msg_d01e00cb", { unitCode, v1: shortUnitName(unit.title) }),
      kidsPillLabel: `${unit.order}. ${shortUnitName(unit.title)}`,
      title: unit.title,
      description: unit.description,
      unlocked: unitCard.unlocked,
      complete: unitCard.complete,
      completedCount,
      totalCount,
      progressPct: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
      starsEarned,
      starsPossible,
      lessons: chapterLessons,
      checkpoint,
      kidsXStart,
      kidsXEnd,
      adultXStart,
      adultXEnd,
    });
  });

  const kidsStageWidth = Math.max(960, chapters[chapters.length - 1]?.kidsXEnd ?? 960);
  const adultStageWidth = Math.max(1100, chapters[chapters.length - 1]?.adultXEnd ?? 1100);

  const activeBoardIndex = findActiveBoardIndex(boardItems, activeLessonId);
  const nextLesson =
    allLessons.find((l) => l.id === activeLessonId) ??
    allLessons[allLessons.length - 1] ??
    null;

  // Real statistics computed from persisted progress
  const completedLessons = allLessons.filter((l) => l.passed).length;
  const totalLessons = allLessons.length;
  const masteredLessons = allLessons.filter((l) => l.mastered).length;
  const totalStars = allLessons.reduce((sum, l) => sum + l.stars, 0);
  const maxStars = totalLessons * 3;
  const platinumCount = allLessons.filter((l) => l.platinum).length;

  const attemptedLessons = allLessons.filter((l) => l.attempts > 0);
  const avgAccuracy =
    attemptedLessons.length > 0
      ? Math.round(
          attemptedLessons.reduce((sum, l) => sum + l.bestAccuracy, 0) / attemptedLessons.length,
        )
      : 0;
  const bestAccuracy = attemptedLessons.reduce((best, l) => Math.max(best, l.bestAccuracy), 0);
  const totalAttempts = allLessons.reduce((sum, l) => sum + l.attempts, 0);
  const totalPasses = allLessons.reduce((sum, l) => sum + l.passes, 0);

  const levelNumber = 1 + Math.floor(completedLessons / 2);
  const levelLabel = levelTitleFor(completedLessons, totalLessons);
  const levelProgressPct =
    totalLessons === 0
      ? 0
      : completedLessons === totalLessons
      ? 100
      : Math.max(12, Math.round(((completedLessons % 2) / 2) * 100));

  const voiceMastery = computeVoiceMastery(allLessons);
  const weeklyActivity = computeWeeklyActivity(practiceDays, todayIso);
  const practicedRows: RoadmapLessonStatRow[] = attemptedLessons.map((l) => ({
    lessonId: l.id,
    code: l.code,
    title: l.title,
    unitTitle: chapters[l.unitIndex]?.title ?? "",
    bpmTarget: l.bpmTarget,
    bestBpm: l.bestBpm,
    lastBpm: l.lastBpm,
    bestAccuracy: l.bestAccuracy,
    consistencyAvgPercent: l.consistency.consistencyAvgPercent,
    avgJitterMs: l.consistency.avgJitterMs,
    completedRunsCount: l.consistency.completedRunsCount,
    minRunsForMastery: l.consistency.minRunsForMastery,
    attempts: l.attempts,
    passes: l.passes,
    stars: l.stars,
    platinum: l.platinum,
    sharp: l.sharp,
    needsReview: l.needsReview,
    passed: l.passed,
    mastered: l.mastered,
  }));

  const stats: RoadmapStats = {
    completedLessons,
    totalLessons,
    masteredLessons,
    totalStars,
    maxStars,
    platinumCount,
    avgAccuracy,
    bestAccuracy,
    totalAttempts,
    totalPasses,
    streakDays: streak.streak,
    practicedToday: streak.practicedToday,
    totalPracticeDays: streak.totalDays,
    levelNumber,
    levelLabel,
    levelProgressPct,
    voiceMastery,
    weeklyActivity,
    practicedRows,
  };

  const medals: RoadmapMedal[] = allLessons.map((l) => ({
    lessonId: l.id,
    unitId: l.unitId,
    unitOrder: chapters[l.unitIndex]?.order ?? 1,
    title: l.title,
    description: l.description,
    badge: l.badge,
    stars: l.stars,
    platinum: l.platinum,
    earned: l.passed,
    unlocked: l.unlocked,
  }));

  const stickers: RoadmapSticker[] = Object.values(STICKERS).map((st) => ({
    id: st.id,
    name: st.name,
    line: st.line,
    tag: STICKER_TAG_KEYS[st.id] ? translate(STICKER_TAG_KEYS[st.id]) : translate("colecao"),
    owned: ownedSet.has(st.id),
  }));

  const achievements = buildAchievements(chapters, allLessons, stats);

  return {
    profileName: profileName.trim(),
    profileInitials: computeProfileInitials(profileName),
    chapters,
    lessons: allLessons,
    boardItems,
    kidsAnchors,
    adultAnchors,
    kidsStageWidth,
    kidsStageHeight: KIDS_STAGE_HEIGHT,
    adultStageWidth,
    adultStageHeight: ADULT_STAGE_HEIGHT,
    activeLessonId,
    activeBoardIndex,
    nextLesson,
    medals,
    stickers,
    achievements,
    stats,
  };
}

function findActiveBoardIndex(items: readonly RoadmapBoardItem[], activeLessonId: string | null): number {
  if (activeLessonId) {
    const idx = items.findIndex((item) => item.kind === "lesson" && item.id === activeLessonId);
    if (idx >= 0) return idx;
  }
  return Math.max(0, items.length - 1);
}

function difficultyFor(unitOrder: number, pieceCount: number): RoadmapDifficultyLabel {
  if (unitOrder <= 2 && pieceCount <= 2) return "Fundamental";
  if (unitOrder >= 8 || pieceCount >= 6) return "Avançado";
  return "Intermediário";
}

function shortUnitName(title: string): string {
  return title.length > 22 ? `${title.slice(0, 21).trim()}…` : title;
}

function levelTitleFor(completed: number, total: number): string {
  if (total > 0 && completed >= total) return translate("mestre_do_ritmo");
  if (completed >= 6) return translate("groove_solido");
  if (completed >= 4) return translate("coordenacao");
  if (completed >= 2) return translate("pulso_firme");
  return translate("aprendiz");
}

function computeVoiceMastery(lessons: readonly RoadmapLessonNode[]): RoadmapVoiceMastery[] {
  const counts = new Map<PieceId, { done: number; total: number }>();
  for (const lesson of lessons) {
    for (const piece of lesson.pieces) {
      const curr = counts.get(piece) ?? { done: 0, total: 0 };
      curr.total += 1;
      if (lesson.passed) curr.done += 1;
      counts.set(piece, curr);
    }
  }
  return [...counts.entries()].map(([pieceId, { done, total }]) => ({
    pieceId,
    label: PIECES[pieceId]?.label ?? pieceId,
    shortLabel: shortPieceLabel(pieceId),
    color: PIECES[pieceId]?.color ?? "#38bdf8",
    completedCount: done,
    totalCount: total,
    pct: total > 0 ? Math.round((done / total) * 100) : 0,
  }));
}

function buildAchievements(
  chapters: readonly RoadmapChapter[],
  lessons: readonly RoadmapLessonNode[],
  stats: RoadmapStats,
): RoadmapAchievement[] {
  const threeStarCount = lessons.filter((l) => l.stars >= 3).length;
  const completedChapters = chapters.filter((c) => c.complete).length;

  const list: RoadmapAchievement[] = [
    {
      id: "ach-first-lesson",
      title: translate("primeiro_passo"),
      condition: translate("conclua_sua_primeira_licao_da_trilha_de_estudo"),
      accent: "#10B981",
      emblem: "hex",
      unlocked: stats.completedLessons >= 1,
      current: Math.min(1, stats.completedLessons),
      max: 1,
      earnedLabel: stats.completedLessons >= 1 ? translate("concluida") : undefined,
    },
    {
      id: "ach-precision",
      title: translate("precisao_cirurgica"),
      condition: translate("alcance_90_ou_mais_de_precisao_em_qualquer_licao"),
      accent: "#38BDF8",
      emblem: "target",
      unlocked: stats.bestAccuracy >= 90,
      current: Math.min(90, stats.bestAccuracy),
      max: 90,
      earnedLabel: stats.bestAccuracy >= 90 ? translate("melhor_marca", { v0: stats.bestAccuracy }) : undefined,
    },
    {
      id: "ach-three-stars",
      title: translate("execucao_exemplar"),
      condition: translate("conquiste_3_estrelas_em_pelo_menos_3_licoes"),
      accent: "#EAB308",
      emblem: "diamond",
      unlocked: threeStarCount >= 3,
      current: Math.min(3, threeStarCount),
      max: 3,
      earnedLabel: threeStarCount >= 3 ? translate("licoes_3", { threeStarCount }) : undefined,
    },
  ];

  chapters.forEach((chapter, idx) => {
    const accents = ["#EF4444", "#F97316", "#EAB308", "#8B5CF6"] as const;
    const emblems: readonly RoadmapEmblemKind[] = ["shield", "wave", "diamond", "hex"];
    list.push({
      id: `ach-chapter-${chapter.id}`,
      title: translate("modulo_dominado", { v0: chapter.code }),
      condition: translate("conclua_todas_as_licoes_de", { v0: chapter.title }),
      accent: accents[idx % accents.length],
      emblem: emblems[idx % emblems.length],
      unlocked: chapter.complete,
      current: chapter.completedCount,
      max: Math.max(1, chapter.totalCount),
      earnedLabel: chapter.complete ? translate("modulo_completo", { v0: chapter.code }) : undefined,
    });
  });

  list.push({
    id: "ach-streak",
    title: translate("constancia_de_estudio"),
    condition: translate("mantenha_7_dias_consecutivos_de_pratica"),
    accent: "#F97316",
    emblem: "pulse",
    unlocked: stats.streakDays >= 7,
    current: Math.min(7, stats.streakDays),
    max: 7,
    earnedLabel: stats.streakDays >= 7 ? translate("dias_seguidos_4", { v0: stats.streakDays }) : undefined,
  });

  if (chapters.length > 0) {
    list.push({
      id: "ach-full-trail",
      title: translate("trilha_completa"),
      condition: translate("complete_todos_os_modulos_da_trilha_de_estudo"),
      accent: "#38BDF8",
      emblem: "diamond",
      unlocked: completedChapters === chapters.length,
      current: completedChapters,
      max: chapters.length,
      earnedLabel: completedChapters === chapters.length ? translate("certificacao_obtida") : undefined,
    });
  }

  return list;
}
