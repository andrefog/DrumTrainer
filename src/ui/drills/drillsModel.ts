import { defineLiveText } from "../../i18n/liveText";
import { translate } from "../../i18n/runtime";
import { extractWaitPassage, totalBarsInScore, type WaitPassage } from "../../engine/waitPassage";
import { isoDay, type LessonProgress } from "../../learn/progress";
import { isFootPiece } from "../../notation/sticking";
import { PIECE_ORDER } from "../../pieces/mapping";
import { presetSongId } from "../../songs/shelf";
import type { Exercise, ExerciseCategory, ExerciseLevel } from "../../train/library";
import type { Hand, Note, PieceId, Score } from "../../types/score";

export type DrillMasteryStatus = "mastered" | "in_progress" | "new";
export type DrillStatusFilter = "all" | "pending" | "mastered";

export type DrillCategoryMeta = {
  id: ExerciseCategory;
  kidsLabel: string;
  adultLabel: string;
  emoji: string;
  accent: string;
  accentDark: string;
};

export const DRILL_CATEGORY_ORDER: readonly ExerciseCategory[] = [
  "grooves",
  "fills",
  "rudiments",
  "feet",
  "songs",
];

export const DRILL_CATEGORIES_META: Record<ExerciseCategory, DrillCategoryMeta> = {
  grooves: {
    id: "grooves",
    get kidsLabel() { return translate("ritmos"); },
    get adultLabel() { return translate("grooves"); },
    emoji: "🥁",
    accent: "#FF6B57",
    accentDark: "#D94632",
  },
  fills: {
    id: "fills",
    get kidsLabel() { return translate("viradas"); },
    get adultLabel() { return translate("viradas"); },
    emoji: "⚡",
    accent: "#F59E0B",
    accentDark: "#C67704",
  },
  rudiments: {
    id: "rudiments",
    get kidsLabel() { return translate("maozinhas"); },
    get adultLabel() { return translate("rudimentos_maos"); },
    emoji: "👐",
    accent: "#8B5CF6",
    accentDark: "#6D28D9",
  },
  feet: {
    id: "feet",
    get kidsLabel() { return translate("pezinhos"); },
    get adultLabel() { return translate("independencia_pes"); },
    emoji: "🦶",
    accent: "#10B981",
    accentDark: "#058A5E",
  },
  songs: {
    id: "songs",
    get kidsLabel() { return translate("pegadas"); },
    get adultLabel() { return translate("pegadas"); },
    emoji: "🎵",
    accent: "#EC4899",
    accentDark: "#BE185D",
  },
};

export type DrillProgressSnapshot = {
  stars: 0 | 1 | 2 | 3;
  platinum: boolean;
  bestAccuracy: number | null;
  bestBpm: number | null;
  attempts: number;
  status: DrillMasteryStatus;
};

export type DrillItem = {
  id: string;
  exercise: Exercise;
  category: ExerciseCategory;
  subFamily: string;
  title: string;
  badge: string;
  difficulty: ExerciseLevel;
  bpm: number;
  meterLabel: string;
  quarters: number;
  barNotes: readonly Note[];
  /** Ordered primary hand sequence in bar 0 for hand-focused drills (e.g. rudiments). */
  barSticking: readonly Hand[];
  pieces: readonly PieceId[];
  stars: 0 | 1 | 2 | 3;
  platinum: boolean;
  bestAccuracy: number | null;
  bestBpm: number | null;
  attempts: number;
  status: DrillMasteryStatus;
};

export type DrillFilterState = {
  category: ExerciseCategory;
  difficulty: ExerciseLevel | "all";
  meter: string | "all";
  status: DrillStatusFilter;
  query: string;
};

export type DrillSubFamilyGroup = {
  subFamily: string;
  items: DrillItem[];
};

const SUBFAMILY_BY_BADGE: Record<string, string> = {
  get rock() { return translate("rock_pop"); },
  get semicolcheias() { return translate("rock_pop"); },
  get "meio-tempo"() { return translate("rock_pop"); },
  get shuffle() { return translate("rock_pop"); },
  get disco() { return translate("disco_funk"); },
  get funk() { return translate("disco_funk"); },
  get bossa() { return translate("brasil_ternarios"); },
  get samba() { return translate("brasil_ternarios"); },
  get valsa() { return translate("brasil_ternarios"); },
  get "6/8"() { return translate("brasil_ternarios"); },
  get "1 tempo"() { return translate("viradas_curtas"); },
  get "2 tempos"() { return translate("viradas_curtas"); },
  get crash() { return translate("viradas_curtas"); },
  get "1 compasso"() { return translate("viradas_completas"); },
  get tons() { return translate("viradas_completas"); },
  get simples() { return translate("rudimentos_base"); },
  get duplos() { return translate("rudimentos_base"); },
  get paradiddle() { return translate("rudimentos_base"); },
  get flam() { return translate("dinamica_ornamentos"); },
  get acentos() { return translate("dinamica_ornamentos"); },
  get bumbo() { return translate("controle_de_bumbo"); },
  get pedal() { return translate("chimbal_pedais"); },
  get "independência"() { return translate("coordenacao_pe_mao"); },
  get pegada() { return translate("pegadas_de_musica"); },
  get galope() { return translate("controle_de_bumbo"); },
  get pés() { return translate("coordenacao_pe_mao"); },
};

export function resolveSubFamily(exercise: Pick<Exercise, "category" | "badge" | "meterLabel">): string {
  const key = exercise.badge.toLowerCase();
  if (SUBFAMILY_BY_BADGE[key]) return SUBFAMILY_BY_BADGE[key];
  if (exercise.meterLabel === "3/4" || exercise.meterLabel === "6/8") return translate("brasil_ternarios");
  if (exercise.category === "grooves") return translate("grooves_gerais");
  if (exercise.category === "fills") return translate("viradas");
  if (exercise.category === "rudiments") return translate("tecnica_de_maos");
  if (exercise.category === "songs") return translate("pegadas_de_musica");
  return translate("independencia_pes");
}

export function resolveDrillProgress(
  exerciseId: string,
  songsProgress?: Readonly<Record<string, Readonly<Record<string, LessonProgress>>>>,
  lessonsProgress?: Readonly<Record<string, LessonProgress>>,
): DrillProgressSnapshot {
  const songBook = songsProgress?.[presetSongId(exerciseId)] ?? songsProgress?.[exerciseId];
  let best: LessonProgress | null = lessonsProgress?.[exerciseId] ?? null;

  if (songBook) {
    for (const entry of Object.values(songBook)) {
      if (!best || entry.bestAccuracy > best.bestAccuracy || entry.stars > best.stars) {
        best = entry;
      }
    }
  }

  if (!best || (best.attempts === 0 && best.stars === 0)) {
    return {
      stars: 0,
      platinum: false,
      bestAccuracy: null,
      bestBpm: null,
      attempts: 0,
      status: "new",
    };
  }

  const platinum = Boolean(best.platinum || (best.stars === 3 && best.bestAccuracy >= 100));
  const mastered = best.stars >= 3 || (best.passes > 0 && best.bestAccuracy >= 90);
  return {
    stars: best.stars,
    platinum,
    bestAccuracy: best.bestAccuracy > 0 ? best.bestAccuracy : null,
    bestBpm: best.bestBpm > 0 ? best.bestBpm : best.lastBpm > 0 ? best.lastBpm : null,
    attempts: best.attempts,
    status: mastered ? "mastered" : "in_progress",
  };
}

export function buildDrillCatalog(
  exercises: readonly Exercise[],
  options: {
    songsProgress?: Readonly<Record<string, Readonly<Record<string, LessonProgress>>>>;
    lessonsProgress?: Readonly<Record<string, LessonProgress>>;
  } = {},
): DrillItem[] {
  return exercises.map((exercise) => {
    const barNotes = exercise.score.notes.filter((note) => note.bar === 0);
    const barSticking = extractPrimaryBarSticking(barNotes, exercise.category);
    const pieceSet = new Set<PieceId>(exercise.score.notes.map((n) => n.piece));
    const pieces = PIECE_ORDER.filter((id) => pieceSet.has(id));
    const progress = resolveDrillProgress(exercise.id, options.songsProgress, options.lessonsProgress);

    const item: DrillItem = {
      id: exercise.id,
      exercise,
      category: exercise.category,
      subFamily: resolveSubFamily(exercise),
      title: "",
      badge: exercise.badge,
      difficulty: exercise.level,
      bpm: exercise.score.bpm,
      meterLabel: exercise.meterLabel,
      quarters: exercise.score.timeSignature[0] || 4,
      barNotes,
      barSticking,
      pieces,
      ...progress,
    };
    defineLiveText(item, "title", () => exercise.title);
    return item;
  });
}

function extractPrimaryBarSticking(barNotes: readonly Note[], category: ExerciseCategory): Hand[] {
  if (category !== "rudiments") return [];
  const sorted = [...barNotes]
    .filter((n) => !isFootPiece(n.piece) && n.hand != null)
    .sort((a, b) => a.t - b.t);
  // For flams (low-vel grace note followed immediately by main stroke with graceHand), keep the main stroke sequence
  const hasGracePairs = sorted.some((n) => n.graceHand != null);
  const filtered = hasGracePairs ? sorted.filter((n) => n.graceHand != null) : sorted;
  return filtered.map((n) => n.hand!);
}

export function availableMeters(drills: readonly DrillItem[]): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const drill of drills) {
    if (!seen.has(drill.meterLabel)) {
      seen.add(drill.meterLabel);
      ordered.push(drill.meterLabel);
    }
  }
  return ordered;
}

export function countDrillsByCategory(drills: readonly DrillItem[]): Record<ExerciseCategory, number> {
  const counts: Record<ExerciseCategory, number> = {
    grooves: 0,
    fills: 0,
    rudiments: 0,
    feet: 0,
    songs: 0,
  };
  for (const d of drills) counts[d.category] += 1;
  return counts;
}

export function filterDrills(drills: readonly DrillItem[], filters: DrillFilterState): DrillItem[] {
  const q = normalizeText(filters.query);
  return drills.filter((drill) => {
    if (drill.category !== filters.category) return false;
    if (filters.difficulty !== "all" && drill.difficulty !== filters.difficulty) return false;
    if (filters.meter !== "all" && drill.meterLabel !== filters.meter) return false;
    if (filters.status === "mastered" && drill.status !== "mastered") return false;
    if (filters.status === "pending" && drill.status === "mastered") return false;
    if (q) {
      const haystack = normalizeText(
        `${drill.title} ${drill.badge} ${drill.subFamily} ${drill.meterLabel} ${drill.difficulty}`,
      );
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function groupDrillsBySubFamily(drills: readonly DrillItem[]): DrillSubFamilyGroup[] {
  const byFamily = new Map<string, DrillItem[]>();
  for (const drill of drills) {
    const list = byFamily.get(drill.subFamily);
    if (list) list.push(drill);
    else byFamily.set(drill.subFamily, [drill]);
  }
  return [...byFamily.entries()].map(([subFamily, items]) => ({ subFamily, items }));
}

/**
 * Deterministically picks 1 recommended daily challenge from the real catalog for the given date.
 * Prefers approachable (Fácil/Médio) unmastered drills so kids always have a fresh, achievable goal.
 */
export function pickDailyChallenge(drills: readonly DrillItem[], dateIso = isoDay(new Date())): DrillItem | null {
  if (drills.length === 0) return null;
  const preferred = drills.filter((d) => d.status !== "mastered" && d.difficulty !== "Difícil");
  const pool = preferred.length > 0 ? preferred : drills;
  const seed = hashDaySeed(dateIso);
  return pool[seed % pool.length] ?? drills[0];
}

/**
 * Generates a balanced 3-exercise warmup from the real catalog:
 * 1 Rudiment (hands) -> 1 Independence/Feet -> 1 Groove.
 */
export function buildQuickWarmup(drills: readonly DrillItem[]): DrillItem[] {
  if (drills.length === 0) return [];
  const pickFrom = (cat: ExerciseCategory, fallbackExcluded: Set<string>): DrillItem | null => {
    const inCat = drills.filter((d) => d.category === cat && !fallbackExcluded.has(d.id));
    if (inCat.length === 0) return null;
    // Prefer an approachable (Fácil / Médio) unmastered drill
    return (
      inCat.find((d) => d.status !== "mastered" && d.difficulty === "Fácil") ??
      inCat.find((d) => d.status !== "mastered" && d.difficulty === "Médio") ??
      inCat.find((d) => d.difficulty === "Fácil") ??
      inCat[0]
    );
  };

  const chosen: DrillItem[] = [];
  const used = new Set<string>();
  for (const cat of ["rudiments", "feet", "grooves"] as const) {
    const picked = pickFrom(cat, used);
    if (picked) {
      chosen.push(picked);
      used.add(picked.id);
    }
  }
  // Fill up to 3 if a custom catalog is missing one of the 3 categories
  for (const drill of drills) {
    if (chosen.length >= 3) break;
    if (!used.has(drill.id)) {
      chosen.push(drill);
      used.add(drill.id);
    }
  }
  return chosen;
}

/**
 * Converts a real Exercise into a WaitPassage payload consumed by the real WaitModeScreen.
 * Single-bar grooves/rudiments/feet are expanded to 2 bars so the fixed 2D stage loops naturally;
 * multi-bar exercises (such as fills ending on bar 2 crash) keep their exact bar count.
 */
export function drillToWaitPassage(exercise: Exercise, bpmOverride?: number): WaitPassage {
  const sourceBars = totalBarsInScore(exercise.score);
  let score: Score = exercise.score;

  if (sourceBars === 1) {
    const duplicated = exercise.score.notes.map((n) => ({ ...n, bar: 1 }));
    score = {
      ...exercise.score,
      sections: exercise.score.sections.map((s) => ({ ...s, barCount: 2 })),
      notes: [...exercise.score.notes, ...duplicated],
    };
  }

  const finalBars = totalBarsInScore(score);
  return extractWaitPassage({
    title: exercise.title,
    score,
    startBar: 0,
    endBar: finalBars - 1,
    bpm: bpmOverride ?? exercise.score.bpm,
  });
}

function normalizeText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function hashDaySeed(dayIso: string): number {
  let hash = 0;
  for (let i = 0; i < dayIso.length; i++) {
    hash = (hash * 31 + dayIso.charCodeAt(i)) >>> 0;
  }
  return hash;
}
