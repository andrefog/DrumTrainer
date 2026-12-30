import type { ProfileKind } from "../profiles/prefs";
import { getThemeById, type ExperienceMode, type ThemeId } from "../theme/themes";
import type { Judgment } from "../types/score";

/**
 * Per-profile configurable timing tolerance (independent of `judgeDifficulty`):
 * - `relaxed`: Relaxado — default for Kids profiles (70 / 135 / 230 ms)
 * - `normal`: Normal — default for Adult profiles (45 / 100 / 200 ms)
 * - `strict`: Rigoroso — tight timing windows (30 / 70 / 135 ms)
 */
export type TimingToleranceId = "relaxed" | "normal" | "strict";

/**
 * Unified preset key accepted across GameEngine, HitJudge, and WaitModeEngine.
 * Keeps legacy `"adult"` (`normal`) and `"kid"` (`relaxed`) aliases for backwards compatibility.
 */
export type HitWindowPresetId = TimingToleranceId | "adult" | "kid";

export type HitWindows = {
  /** Maximum |deltaMs| for Perfeito (perfect). */
  readonly perfectMs: number;
  /** Maximum |deltaMs| for Bom (good). */
  readonly goodMs: number;
  /** Maximum |deltaMs| for Ruim (poor). Anything beyond this is Errou (miss). */
  readonly poorMs: number;
};

export const TIMING_TOLERANCE_ORDER: readonly TimingToleranceId[] = [
  "relaxed",
  "normal",
  "strict",
] as const;

export const TIMING_TOLERANCE_WINDOWS: Record<TimingToleranceId, HitWindows> = {
  relaxed: {
    perfectMs: 70,
    goodMs: 135,
    poorMs: 230,
  },
  normal: {
    perfectMs: 45,
    goodMs: 100,
    poorMs: 200,
  },
  strict: {
    perfectMs: 30,
    goodMs: 70,
    poorMs: 135,
  },
} as const;

export type TimingToleranceMeta = {
  readonly id: TimingToleranceId;
  readonly label: string;
  readonly description: string;
  readonly windowsText: string;
};

export const TIMING_TOLERANCE_META: Record<TimingToleranceId, TimingToleranceMeta> = {
  relaxed: {
    id: "relaxed",
    label: "Relaxado",
    description: "Mais folga para aprender e tocar com confiança (padrão Infantil).",
    windowsText: "Perfeito ±70 ms · Bom ±135 ms · Ruim ±230 ms",
  },
  normal: {
    id: "normal",
    label: "Normal",
    description: "Perfeito e Bom exigentes com teto humano para variações (padrão Adulto).",
    windowsText: "Perfeito ±45 ms · Bom ±100 ms · Ruim ±200 ms",
  },
  strict: {
    id: "strict",
    label: "Rigoroso",
    description: "Janelas curtas para refinar o groove e a precisão no metrônomo.",
    windowsText: "Perfeito ±30 ms · Bom ±70 ms · Ruim ±135 ms",
  },
} as const;

/**
 * Single Source of Truth for hit-judgment timing windows (in milliseconds)
 * shared across Main Game (Songs), Aprender (Learn), and Treinos (Drills).
 */
export const HIT_WINDOWS: Record<HitWindowPresetId, HitWindows> = {
  relaxed: TIMING_TOLERANCE_WINDOWS.relaxed,
  normal: TIMING_TOLERANCE_WINDOWS.normal,
  strict: TIMING_TOLERANCE_WINDOWS.strict,
  adult: TIMING_TOLERANCE_WINDOWS.normal,
  kid: TIMING_TOLERANCE_WINDOWS.relaxed,
} as const;

export const DEFAULT_HIT_WINDOW_PRESET: HitWindowPresetId = "normal";

export type JudgmentDisplayMeta = {
  readonly label: string;
  readonly floater: string;
  readonly color: string;
};

export const JUDGMENT_DISPLAY: Record<Judgment, JudgmentDisplayMeta> = {
  perfect: {
    label: "Perfeito",
    floater: "PERFEITO",
    color: "#4ade80",
  },
  good: {
    label: "Bom",
    floater: "BOM",
    color: "#fbbf24",
  },
  poor: {
    label: "Ruim",
    floater: "RUIM",
    color: "#fb923c",
  },
  miss: {
    label: "Passou",
    floater: "PASSOU",
    color: "#f87171",
  },
} as const;

export function isTimingTolerance(value: unknown): value is TimingToleranceId {
  return value === "relaxed" || value === "normal" || value === "strict";
}

export function defaultTimingToleranceForKind(kind: ProfileKind): TimingToleranceId {
  return kind === "adult" ? "normal" : "relaxed";
}

export function defaultTimingToleranceForExperienceMode(mode: ExperienceMode): TimingToleranceId {
  return mode === "kids" ? "relaxed" : "normal";
}

export function normalizeHitWindowPreset(
  preset: HitWindowPresetId = DEFAULT_HIT_WINDOW_PRESET,
): TimingToleranceId {
  if (preset === "relaxed" || preset === "kid") return "relaxed";
  if (preset === "strict") return "strict";
  return "normal";
}

export function getHitWindows(preset: HitWindowPresetId = DEFAULT_HIT_WINDOW_PRESET): HitWindows {
  return HIT_WINDOWS[preset] ?? TIMING_TOLERANCE_WINDOWS.normal;
}

export function hitWindowPresetForExperienceMode(mode: ExperienceMode): HitWindowPresetId {
  return mode === "kids" ? "kid" : "adult";
}

export function hitWindowPresetForTheme(theme: ThemeId | string): HitWindowPresetId {
  return getThemeById(theme).category === "kids" ? "kid" : "adult";
}

export function hitWindowPresetForKind(kind: ProfileKind): HitWindowPresetId {
  return kind === "kid" ? "kid" : "adult";
}

/**
 * Unified hit-delta classifier shared by Main Game and Training (Junto & Livre).
 * `deltaMs` is real-time AudioContext error in milliseconds (negative = early, positive = late).
 */
export function classifyHitDelta(
  deltaMs: number,
  preset: HitWindowPresetId = DEFAULT_HIT_WINDOW_PRESET,
): Judgment {
  if (!Number.isFinite(deltaMs)) return "miss";
  const abs = Math.abs(deltaMs);
  const windows = getHitWindows(preset);
  if (abs <= windows.perfectMs) return "perfect";
  if (abs <= windows.goodMs) return "good";
  if (abs <= windows.poorMs) return "poor";
  return "miss";
}

export function isHitJudgment(judgment: Judgment): judgment is "perfect" | "good" | "poor" {
  return judgment === "perfect" || judgment === "good" || judgment === "poor";
}
