import type { BestRun } from "../judge/bestRun";
import type { JudgeDifficultyId } from "../judge/difficulty";
import type { SessionSummary } from "../judge/scoring";
import { evaluateSessionValidity } from "../judge/sessionValidity";
import { PIECE_ORDER } from "../pieces/mapping";
import { EXERCISES, type ExerciseCategory } from "../train/library";
import type {
  AchievementLevel,
  PieceHitStats,
  PieceId,
  ProfileStats,
  UnlockedAchievement,
  VisualMode,
} from "../types/score";

export type SessionFlushKind = "song" | "lesson" | "drill";

export type SessionFlushPayload = {
  kind: SessionFlushKind;
  summary: SessionSummary;
  /** Active play/training time in seconds (excluding idle/pauses). */
  playTimeSec: number;
  /** True when the song/lesson/drill was completed naturally (not exited mid-way). */
  completed: boolean;
  /** Song, lesson, or drill identity key. */
  songId?: string;
  /** Playback speed ratio (e.g. 0.75 for 75%, 1.0 for 100%). */
  playbackRate?: number;
  /** Visual mode used during the run; `staffOnly` is true only if the whole song stayed in pure staff mode. */
  visualMode?: VisualMode;
  staffOnly?: boolean;
  /** Judge difficulty used for the song run. */
  judgeDifficulty?: JudgeDifficultyId;
  /** True when the mascot entered Rock mood during this song. */
  rockMoodReached?: boolean;
  /** True when the player beat their own previous saved record (`comparison.status === "new-record"`). */
  beatOwnRecord?: boolean;
  /** True when a lesson or drill achieved a Platinum clear (100% / 0 misses). */
  platinum?: boolean;
  /** True when the lesson/drill passed its goal. */
  passed?: boolean;
  /** Drill category when `kind === "drill"`. */
  drillCategory?: ExerciseCategory;
  /** Updated counts derived from profile progress maps (keeps counts authoritative and deduplicated). */
  lessonsCompletedCount?: number;
  drillsCompletedCount?: number;
  completedDrillCategories?: readonly string[];
};

const ISO_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ARRAY_ITEMS = 5_000;
const MAX_DAILY_ENTRIES = 730;
const DRILL_CATEGORY_BY_ID = new Map<string, ExerciseCategory>(
  EXERCISES.map((ex) => [ex.id, ex.category]),
);
const DRILL_IDS_BY_CATEGORY = new Map<ExerciseCategory, string[]>();
for (const ex of EXERCISES) {
  const bucket = DRILL_IDS_BY_CATEGORY.get(ex.category) ?? [];
  bucket.push(ex.id);
  DRILL_IDS_BY_CATEGORY.set(ex.category, bucket);
}

export function createEmptyPieceStats(): Record<PieceId, PieceHitStats> {
  const result = {} as Record<PieceId, PieceHitStats>;
  for (const piece of PIECE_ORDER) {
    result[piece] = { hits: 0, total: 0, perfects: 0 };
  }
  return result;
}

export function createEmptyProfileStats(): ProfileStats {
  return {
    totalPlayTimeSec: 0,
    totalNotesHit: 0,
    totalNotesPlayed: 0,
    hitCounts: { perfect: 0, good: 0, poor: 0, miss: 0 },
    extraHitsCount: 0,
    totalSessions: 0,
    fullCombosCount: 0,
    platinasCount: 0,
    maxComboEver: 0,
    streakDays: 0,
    maxStreakDays: 0,
    lastPracticeDate: "",
    pieceStats: createEmptyPieceStats(),
    uniqueSongsPlayed: [],
    uniqueSongsCompleted90: [],
    lessonsCompletedCount: 0,
    drillsCompletedCount: 0,
    avgJitterMs: 0,
    avgTimingOffsetMs: 0,
    timingSamplesCount: 0,
    maxPerfectStreakEver: 0,
    uniqueSongsCompleted70: [],
    uniqueSongsCompleted80: [],
    uniqueSongsCompleted100: [],
    slowPracticedSongs: [],
    slowToRealSongs: [],
    staffOnlyCompletedSongs: [],
    esteparioCompletedSongs: [],
    rockModeSongs: [],
    marathonNotesBest: 0,
    swissClockCount: 0,
    lateNightCount: 0,
    fillDrillsCompletedCount: 0,
    completedDrillCategories: [],
    heartbreakCount: 0,
    neverGiveUpCount: 0,
    recordBeatsCount: 0,
    dailyActivity: {},
  };
}

export function cloneProfileStats(stats: ProfileStats): ProfileStats {
  const pieceStats = createEmptyPieceStats();
  for (const piece of PIECE_ORDER) {
    const entry = stats.pieceStats[piece];
    pieceStats[piece] = entry
      ? { hits: entry.hits, total: entry.total, perfects: entry.perfects }
      : { hits: 0, total: 0, perfects: 0 };
  }
  return {
    ...stats,
    hitCounts: { ...stats.hitCounts },
    pieceStats,
    uniqueSongsPlayed: [...stats.uniqueSongsPlayed],
    uniqueSongsCompleted90: [...stats.uniqueSongsCompleted90],
    uniqueSongsCompleted70: [...stats.uniqueSongsCompleted70],
    uniqueSongsCompleted80: [...stats.uniqueSongsCompleted80],
    uniqueSongsCompleted100: [...stats.uniqueSongsCompleted100],
    slowPracticedSongs: [...stats.slowPracticedSongs],
    slowToRealSongs: [...stats.slowToRealSongs],
    staffOnlyCompletedSongs: [...stats.staffOnlyCompletedSongs],
    esteparioCompletedSongs: [...stats.esteparioCompletedSongs],
    rockModeSongs: [...stats.rockModeSongs],
    completedDrillCategories: [...stats.completedDrillCategories],
    dailyActivity: { ...stats.dailyActivity },
  };
}

export function cloneUnlockedAchievements(
  map: Readonly<Record<string, UnlockedAchievement>>,
): Record<string, UnlockedAchievement> {
  const out: Record<string, UnlockedAchievement> = {};
  for (const [id, entry] of Object.entries(map)) {
    out[id] = { unlockedAt: entry.unlockedAt, level: entry.level };
  }
  return out;
}

export function sanitizeUnlockedAchievements(
  raw: unknown,
): Record<string, UnlockedAchievement> {
  if (!isRecord(raw)) return {};
  const out: Record<string, UnlockedAchievement> = {};
  for (const [id, value] of Object.entries(raw)) {
    if (!id || !isRecord(value)) continue;
    const level = clampAchievementLevel(value.level);
    if (!level) continue;
    const unlockedAt = typeof value.unlockedAt === "string" ? value.unlockedAt : "";
    out[id] = { unlockedAt, level };
  }
  return out;
}

export function sanitizeProfileStats(raw: unknown): ProfileStats | null {
  if (!isRecord(raw)) return null;
  const base = createEmptyProfileStats();
  const rawHits = isRecord(raw.hitCounts) ? raw.hitCounts : {};
  const perfect = clampInt(rawHits.perfect, 0, 1_000_000_000);
  const good = clampInt(rawHits.good, 0, 1_000_000_000);
  const poor = clampInt(rawHits.poor, 0, 1_000_000_000);
  const miss = clampInt(rawHits.miss, 0, 1_000_000_000);
  const derivedHit = perfect + good + poor;
  const derivedPlayed = derivedHit + miss;

  const pieceStats = createEmptyPieceStats();
  if (isRecord(raw.pieceStats)) {
    for (const piece of PIECE_ORDER) {
      const entry = raw.pieceStats[piece];
      if (!isRecord(entry)) continue;
      const hits = clampInt(entry.hits, 0, 1_000_000_000);
      const total = Math.max(hits, clampInt(entry.total, 0, 1_000_000_000));
      const perfects = Math.min(hits, clampInt(entry.perfects, 0, 1_000_000_000));
      pieceStats[piece] = { hits, total, perfects };
    }
  }

  const dailyActivity: Record<string, number> = {};
  if (isRecord(raw.dailyActivity)) {
    const entries = Object.entries(raw.dailyActivity)
      .filter(([day]) => ISO_DAY_RE.test(day))
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-MAX_DAILY_ENTRIES);
    for (const [day, count] of entries) {
      const cleanCount = clampInt(count, 0, 10_000);
      if (cleanCount > 0) dailyActivity[day] = cleanCount;
    }
  }

  const uniqueSongsCompleted100 = sanitizeStringList(raw.uniqueSongsCompleted100);
  const uniqueSongsCompleted90 = mergeUniqueStrings(
    sanitizeStringList(raw.uniqueSongsCompleted90),
    uniqueSongsCompleted100,
  );
  const uniqueSongsCompleted80 = mergeUniqueStrings(
    sanitizeStringList(raw.uniqueSongsCompleted80),
    uniqueSongsCompleted90,
  );
  const uniqueSongsCompleted70 = mergeUniqueStrings(
    sanitizeStringList(raw.uniqueSongsCompleted70),
    uniqueSongsCompleted80,
  );
  const uniqueSongsPlayed = mergeUniqueStrings(
    sanitizeStringList(raw.uniqueSongsPlayed),
    uniqueSongsCompleted70,
  );

  const streakDays = clampInt(raw.streakDays, 0, 100_000);
  const maxStreakDays = Math.max(streakDays, clampInt(raw.maxStreakDays, 0, 100_000));

  return {
    ...base,
    totalPlayTimeSec: clampFloat(raw.totalPlayTimeSec, 0, 1_000_000_000, 1),
    totalNotesHit: Math.max(derivedHit, clampInt(raw.totalNotesHit, 0, 1_000_000_000)),
    totalNotesPlayed: Math.max(derivedPlayed, clampInt(raw.totalNotesPlayed, 0, 1_000_000_000)),
    hitCounts: { perfect, good, poor, miss },
    extraHitsCount: clampInt(raw.extraHitsCount, 0, 1_000_000_000),
    totalSessions: clampInt(raw.totalSessions, 0, 10_000_000),
    fullCombosCount: clampInt(raw.fullCombosCount, 0, 10_000_000),
    platinasCount: clampInt(raw.platinasCount, 0, 10_000_000),
    maxComboEver: clampInt(raw.maxComboEver, 0, 10_000_000),
    streakDays,
    maxStreakDays,
    lastPracticeDate:
      typeof raw.lastPracticeDate === "string" && ISO_DAY_RE.test(raw.lastPracticeDate)
        ? raw.lastPracticeDate
        : "",
    pieceStats,
    uniqueSongsPlayed,
    uniqueSongsCompleted90,
    lessonsCompletedCount: clampInt(raw.lessonsCompletedCount, 0, 100_000),
    drillsCompletedCount: clampInt(raw.drillsCompletedCount, 0, 100_000),
    avgJitterMs: clampFloat(raw.avgJitterMs, 0, 500, 1),
    avgTimingOffsetMs: clampFloat(raw.avgTimingOffsetMs, -500, 500, 1),
    timingSamplesCount: clampInt(raw.timingSamplesCount, 0, 10_000_000),
    maxPerfectStreakEver: clampInt(raw.maxPerfectStreakEver, 0, 10_000_000),
    uniqueSongsCompleted70,
    uniqueSongsCompleted80,
    uniqueSongsCompleted100,
    slowPracticedSongs: sanitizeStringList(raw.slowPracticedSongs),
    slowToRealSongs: sanitizeStringList(raw.slowToRealSongs),
    staffOnlyCompletedSongs: sanitizeStringList(raw.staffOnlyCompletedSongs),
    esteparioCompletedSongs: sanitizeStringList(raw.esteparioCompletedSongs),
    rockModeSongs: sanitizeStringList(raw.rockModeSongs),
    marathonNotesBest: clampInt(raw.marathonNotesBest, 0, 1_000_000),
    swissClockCount: clampInt(raw.swissClockCount, 0, 10_000_000),
    lateNightCount: clampInt(raw.lateNightCount, 0, 10_000_000),
    fillDrillsCompletedCount: clampInt(raw.fillDrillsCompletedCount, 0, 100_000),
    completedDrillCategories: sanitizeStringList(raw.completedDrillCategories),
    heartbreakCount: clampInt(raw.heartbreakCount, 0, 10_000_000),
    neverGiveUpCount: clampInt(raw.neverGiveUpCount, 0, 10_000_000),
    recordBeatsCount: clampInt(raw.recordBeatsCount, 0, 10_000_000),
    dailyActivity,
  };
}

/**
 * Computes current streak (anchored at today or yesterday), longest historical streak,
 * and last practice date from a list of `YYYY-MM-DD` strings.
 */
export function computeStreakMetrics(
  practiceDays: readonly string[],
  todayIso: string,
): { streakDays: number; maxStreakDays: number; lastPracticeDate: string } {
  const unique = [...new Set(practiceDays.filter((d) => ISO_DAY_RE.test(d)))].sort();
  if (unique.length === 0) {
    return { streakDays: 0, maxStreakDays: 0, lastPracticeDate: "" };
  }
  const lastPracticeDate = unique[unique.length - 1] ?? "";
  const known = new Set(unique);
  const anchor = known.has(todayIso) ? todayIso : previousIsoDay(todayIso);
  let streakDays = 0;
  let cursor = anchor;
  while (known.has(cursor)) {
    streakDays += 1;
    cursor = previousIsoDay(cursor);
  }

  let maxStreakDays = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of unique) {
    if (prev !== null && nextIsoDay(prev) === day) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > maxStreakDays) maxStreakDays = run;
    prev = day;
  }

  return { streakDays, maxStreakDays: Math.max(maxStreakDays, streakDays), lastPracticeDate };
}

type LegacyLessonProgressLike = {
  stars: number;
  platinum?: boolean;
  attempts: number;
  passes: number;
  recentRuns?: ReadonlyArray<{ jitterMs?: number }>;
};

/**
 * Computes authoritative lesson/drill completion counts and completed drill categories
 * from a profile's `lessons` and `songs` progress maps.
 */
export function computeCurriculumProgressCounts(input: {
  lessons: Readonly<Record<string, LegacyLessonProgressLike>>;
  songs: Readonly<Record<string, Readonly<Record<string, LegacyLessonProgressLike>>>>;
}): {
  lessonsCompletedCount: number;
  drillsCompletedCount: number;
  fillDrillsCompletedCount: number;
  completedDrillCategories: string[];
} {
  let lessonsCompletedCount = 0;
  for (const progress of Object.values(input.lessons)) {
    if (progress.passes > 0 || progress.stars >= 1) {
      lessonsCompletedCount += 1;
    }
  }

  const passedDrillIds = new Set<string>();
  let drillsCompletedCount = 0;
  let fillDrillsCompletedCount = 0;
  for (const [songKey, book] of Object.entries(input.songs)) {
    const passedAny = Object.values(book).some((step) => step.passes > 0 || step.stars >= 1);
    if (!passedAny) continue;
    drillsCompletedCount += 1;
    const rawId = songKey.startsWith("preset:") ? songKey.slice("preset:".length) : songKey;
    if (DRILL_CATEGORY_BY_ID.has(rawId)) {
      passedDrillIds.add(rawId);
      if (DRILL_CATEGORY_BY_ID.get(rawId) === "fills") {
        fillDrillsCompletedCount += 1;
      }
    }
  }
  for (const [lessonId, progress] of Object.entries(input.lessons)) {
    if (progress.passes > 0 || progress.stars >= 1) {
      if (DRILL_CATEGORY_BY_ID.has(lessonId)) {
        passedDrillIds.add(lessonId);
        if (DRILL_CATEGORY_BY_ID.get(lessonId) === "fills") {
          fillDrillsCompletedCount += 1;
        }
      }
    }
  }

  const completedDrillCategories: string[] = [];
  for (const [category, ids] of DRILL_IDS_BY_CATEGORY.entries()) {
    if (ids.length > 0 && ids.every((id) => passedDrillIds.has(id))) {
      completedDrillCategories.push(category);
    }
  }

  return {
    lessonsCompletedCount,
    drillsCompletedCount,
    fillDrillsCompletedCount,
    completedDrillCategories,
  };
}

/**
 * Retroactively initializes `ProfileStats` for an existing profile that predates
 * the Conquistas & Estatísticas feature, preserving all historical progress from
 * `bestRuns`, `lessons`, `songs`, and `practiceDays`.
 */
export function migrateProfileStatsFromLegacy(input: {
  bestRuns: Readonly<Record<string, BestRun>>;
  lessons: Readonly<Record<string, LegacyLessonProgressLike>>;
  songs: Readonly<Record<string, Readonly<Record<string, LegacyLessonProgressLike>>>>;
  practiceDays: readonly string[];
  todayIso: string;
}): ProfileStats {
  const stats = createEmptyProfileStats();

  const songsPlayed = new Set<string>();
  const songs70 = new Set<string>();
  const songs80 = new Set<string>();
  const songs90 = new Set<string>();
  const songs100 = new Set<string>();
  const esteparioSongs = new Set<string>();

  for (const [key, run] of Object.entries(input.bestRuns)) {
    const parts = key.split("::");
    const songId = parts[0] || key;
    const difficulty = parts[2] ?? "";
    songsPlayed.add(songId);
    stats.totalSessions += 1;

    const p = run.counts.perfect;
    const g = run.counts.good;
    const b = run.counts.bad;
    const m = run.counts.miss;
    const hits = p + g + b;
    const total = hits + m;
    stats.hitCounts.perfect += p;
    stats.hitCounts.good += g;
    stats.hitCounts.poor += b;
    stats.hitCounts.miss += m;
    stats.totalNotesHit += hits;
    stats.totalNotesPlayed += total;
    if (run.maxCombo > stats.maxComboEver) stats.maxComboEver = run.maxCombo;

    if (run.accuracy >= 70) songs70.add(songId);
    if (run.accuracy >= 80) songs80.add(songId);
    if (run.accuracy >= 90) {
      songs90.add(songId);
      if (total > stats.marathonNotesBest) stats.marathonNotesBest = total;
    }
    if (run.accuracy >= 100 && m === 0 && total > 0) {
      songs100.add(songId);
      stats.platinasCount += 1;
    }
    if (m === 0 && total > 0) {
      stats.fullCombosCount += 1;
    }
    if (difficulty === "estepario" && run.accuracy >= 85) {
      esteparioSongs.add(songId);
    }
    if (m === 1 && run.accuracy >= 98) {
      stats.heartbreakCount += 1;
    }
    if (total > 0 && run.accuracy < 40) {
      stats.neverGiveUpCount += 1;
    }
    if (run.playedAt > 0) {
      const day = formatLocalIsoDay(new Date(run.playedAt));
      stats.dailyActivity[day] = (stats.dailyActivity[day] ?? 0) + 1;
    }
  }

  let jitterSum = 0;
  let jitterCount = 0;
  for (const lesson of Object.values(input.lessons)) {
    stats.totalSessions += Math.max(0, lesson.attempts || 0);
    if (lesson.platinum) stats.platinasCount += 1;
    for (const run of lesson.recentRuns ?? []) {
      if (typeof run.jitterMs === "number" && Number.isFinite(run.jitterMs) && run.jitterMs > 0) {
        jitterSum += run.jitterMs;
        jitterCount += 1;
      }
    }
  }
  for (const book of Object.values(input.songs)) {
    for (const step of Object.values(book)) {
      stats.totalSessions += Math.max(0, step.attempts || 0);
      if (step.platinum) stats.platinasCount += 1;
      for (const run of step.recentRuns ?? []) {
        if (typeof run.jitterMs === "number" && Number.isFinite(run.jitterMs) && run.jitterMs > 0) {
          jitterSum += run.jitterMs;
          jitterCount += 1;
        }
      }
    }
  }

  if (jitterCount > 0) {
    stats.avgJitterMs = round1(jitterSum / jitterCount);
    stats.timingSamplesCount = jitterCount;
  }

  const curriculum = computeCurriculumProgressCounts({
    lessons: input.lessons,
    songs: input.songs,
  });
  stats.lessonsCompletedCount = curriculum.lessonsCompletedCount;
  stats.drillsCompletedCount = curriculum.drillsCompletedCount;
  stats.fillDrillsCompletedCount = curriculum.fillDrillsCompletedCount;
  stats.completedDrillCategories = curriculum.completedDrillCategories;

  stats.uniqueSongsPlayed = [...songsPlayed];
  stats.uniqueSongsCompleted70 = [...songs70];
  stats.uniqueSongsCompleted80 = [...songs80];
  stats.uniqueSongsCompleted90 = [...songs90];
  stats.uniqueSongsCompleted100 = [...songs100];
  stats.esteparioCompletedSongs = [...esteparioSongs];

  const streak = computeStreakMetrics(input.practiceDays, input.todayIso);
  stats.streakDays = streak.streakDays;
  stats.maxStreakDays = streak.maxStreakDays;
  stats.lastPracticeDate = streak.lastPracticeDate;

  for (const day of input.practiceDays) {
    if (ISO_DAY_RE.test(day) && !stats.dailyActivity[day]) {
      stats.dailyActivity[day] = 1;
    }
  }

  return stats;
}

/**
 * Pure session flush accumulator: merges an in-memory finished/exited session into
 * a profile's persisted `ProfileStats`.
 */
export function mergeSessionIntoProfileStats(
  previous: ProfileStats,
  payload: SessionFlushPayload,
  practiceDays: readonly string[],
  now: Date,
): ProfileStats {
  const next = cloneProfileStats(previous);
  const { summary } = payload;
  const perfect = Math.max(0, Math.round(summary.perfect || 0));
  const good = Math.max(0, Math.round(summary.good || 0));
  const poor = Math.max(0, Math.round(summary.poor ?? 0));
  const miss = Math.max(0, Math.round(summary.miss || 0));
  const validity = evaluateSessionValidity(summary);
  const hits = validity.totalHits;
  const total = validity.totalNotes;

  // Zero real hits -> playback/audition only; never mutate play time, sessions, streak, or achievements.
  if (!validity.isValidPlay) return next;

  const safePlaySec = Number.isFinite(payload.playTimeSec) ? Math.max(0, payload.playTimeSec) : 0;
  next.totalPlayTimeSec = round1(next.totalPlayTimeSec + safePlaySec);

  next.totalSessions += 1;
  next.hitCounts.perfect += perfect;
  next.hitCounts.good += good;
  next.hitCounts.poor += poor;
  next.hitCounts.miss += miss;
  next.extraHitsCount = (next.extraHitsCount ?? 0) + Math.max(0, Math.round(summary.extraHits ?? 0));
  next.totalNotesHit += hits;
  next.totalNotesPlayed += total;

  if (summary.maxCombo > next.maxComboEver) {
    next.maxComboEver = Math.round(summary.maxCombo);
  }
  if (typeof summary.maxPerfectStreak === "number" && summary.maxPerfectStreak > next.maxPerfectStreakEver) {
    next.maxPerfectStreakEver = Math.round(summary.maxPerfectStreak);
  }

  if (summary.pieceStats) {
    for (const piece of PIECE_ORDER) {
      const delta = summary.pieceStats[piece];
      if (!delta) continue;
      next.pieceStats[piece].hits += Math.max(0, Math.round(delta.hits || 0));
      next.pieceStats[piece].total += Math.max(0, Math.round(delta.total || 0));
      next.pieceStats[piece].perfects += Math.max(0, Math.round(delta.perfects || 0));
    }
  }

  const hasTimingSamples =
    hits > 0 &&
    ((typeof summary.jitterMs === "number" && Number.isFinite(summary.jitterMs)) ||
      (summary.averageMs !== null && Number.isFinite(summary.averageMs)));
  if (hasTimingSamples) {
    const prevCount = next.timingSamplesCount;
    const nextCount = prevCount + 1;
    const jitter =
      typeof summary.jitterMs === "number" && Number.isFinite(summary.jitterMs)
        ? Math.max(0, summary.jitterMs)
        : next.avgJitterMs;
    const offset =
      summary.averageMs !== null && Number.isFinite(summary.averageMs)
        ? summary.averageMs
        : next.avgTimingOffsetMs;
    next.avgJitterMs = round1((next.avgJitterMs * prevCount + jitter) / nextCount);
    next.avgTimingOffsetMs = round1((next.avgTimingOffsetMs * prevCount + offset) / nextCount);
    next.timingSamplesCount = nextCount;
  }

  if (payload.completed && validity.hasMinimumEngagement && now.getHours() >= 22) {
    next.lateNightCount += 1;
  }

  const isFullCombo = payload.completed && validity.hasMinimumEngagement && total > 0 && miss === 0;
  if (isFullCombo) {
    next.fullCombosCount += 1;
  }
  const isPlatinum =
    validity.hasMinimumEngagement &&
    (payload.platinum === true || (payload.completed && total > 0 && miss === 0 && summary.accuracy >= 100));
  if (isPlatinum) {
    next.platinasCount += 1;
  }

  if (payload.kind === "song") {
    const songId = payload.songId?.trim() || "unknown";
    pushUnique(next.uniqueSongsPlayed, songId);

    const speed = payload.playbackRate ?? 1;
    if (speed < 0.8 && validity.hasMinimumEngagement) {
      pushUnique(next.slowPracticedSongs, songId);
    }

    if (payload.rockMoodReached && validity.hasMinimumEngagement) {
      pushUnique(next.rockModeSongs, songId);
    }

    if (payload.beatOwnRecord) {
      next.recordBeatsCount += 1;
    }

    if (payload.completed && validity.hasMinimumEngagement && total > 0) {
      if (summary.accuracy >= 70) pushUnique(next.uniqueSongsCompleted70, songId);
      if (summary.accuracy >= 80) pushUnique(next.uniqueSongsCompleted80, songId);
      if (summary.accuracy >= 90) {
        pushUnique(next.uniqueSongsCompleted90, songId);
        if (total > next.marathonNotesBest) {
          next.marathonNotesBest = total;
        }
      }
      if (summary.accuracy >= 100 && miss === 0) {
        pushUnique(next.uniqueSongsCompleted100, songId);
      }
      if (speed >= 0.99 && summary.accuracy >= 85 && next.slowPracticedSongs.includes(songId)) {
        pushUnique(next.slowToRealSongs, songId);
      }
      if (payload.staffOnly && summary.accuracy >= 85) {
        pushUnique(next.staffOnlyCompletedSongs, songId);
      }
      if (payload.judgeDifficulty === "estepario" && summary.accuracy >= 85) {
        pushUnique(next.esteparioCompletedSongs, songId);
      }
      if (
        typeof summary.jitterMs === "number" &&
        summary.jitterMs > 0 &&
        summary.jitterMs <= 22 &&
        summary.tendency === "no tempo" &&
        hits >= 8
      ) {
        next.swissClockCount += 1;
      }
      if (miss === 1 && summary.accuracy >= 98) {
        next.heartbreakCount += 1;
      }
      if (summary.accuracy < 40) {
        next.neverGiveUpCount += 1;
      }
    }
  } else if (payload.kind === "drill") {
    if (
      payload.completed &&
      validity.hasMinimumEngagement &&
      payload.passed !== false &&
      payload.drillCategory === "fills"
    ) {
      next.fillDrillsCompletedCount += 1;
    }
  }

  if (typeof payload.lessonsCompletedCount === "number") {
    next.lessonsCompletedCount = Math.max(next.lessonsCompletedCount, payload.lessonsCompletedCount);
  }
  if (typeof payload.drillsCompletedCount === "number") {
    next.drillsCompletedCount = Math.max(next.drillsCompletedCount, payload.drillsCompletedCount);
  }
  if (payload.completedDrillCategories) {
    for (const cat of payload.completedDrillCategories) {
      pushUnique(next.completedDrillCategories, cat);
    }
  }

  const todayIso = formatLocalIsoDay(now);
  next.dailyActivity[todayIso] = (next.dailyActivity[todayIso] ?? 0) + 1;
  const allDays = practiceDays.includes(todayIso) ? practiceDays : [...practiceDays, todayIso];
  const streak = computeStreakMetrics(allDays, todayIso);
  next.streakDays = streak.streakDays;
  next.maxStreakDays = Math.max(next.maxStreakDays, streak.maxStreakDays);
  next.lastPracticeDate = streak.lastPracticeDate;

  return next;
}

export function formatLocalIsoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function previousIsoDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() - 1);
  return formatLocalIsoDay(date);
}

function nextIsoDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() + 1);
  return formatLocalIsoDay(date);
}

function pushUnique(list: string[], value: string) {
  if (!value || list.includes(value) || list.length >= MAX_ARRAY_ITEMS) return;
  list.push(value);
}

function sanitizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || !item.trim() || seen.has(item)) continue;
    seen.add(item);
    out.push(item);
    if (out.length >= MAX_ARRAY_ITEMS) break;
  }
  return out;
}

function mergeUniqueStrings(a: readonly string[], b: readonly string[]): string[] {
  const out = [...a];
  for (const item of b) pushUnique(out, item);
  return out;
}

function clampAchievementLevel(value: unknown): AchievementLevel | null {
  if (value === 1 || value === 2 || value === 3 || value === 4) return value;
  return null;
}

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clampFloat(value: unknown, min: number, max: number, decimals: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return min;
  const clamped = Math.min(max, Math.max(min, value));
  const factor = 10 ** decimals;
  return Math.round(clamped * factor) / factor;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
