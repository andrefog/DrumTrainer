import { translate } from "../i18n/runtime";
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
};

export type TimingToleranceMeta = {
  readonly id: TimingToleranceId;
  readonly label: string;
  readonly description: string;
  readonly windowsText: string;
};

export const TIMING_TOLERANCE_META: Record<TimingToleranceId, TimingToleranceMeta> = {
  relaxed: {
    id: "relaxed",
    get label() { return translate("relaxado"); },
    get description() { return translate("mais_folga_para_aprender_e_tocar_com_confianca_padrao_in"); },
    get windowsText() { return translate("perfeito_70_ms_bom_135_ms_ruim_230_ms"); },
  },
  normal: {
    id: "normal",
    get label() { return translate("normal"); },
    get description() { return translate("perfeito_e_bom_exigentes_com_teto_humano_para_variacoes_"); },
    get windowsText() { return translate("perfeito_45_ms_bom_100_ms_ruim_200_ms"); },
  },
  strict: {
    id: "strict",
    get label() { return translate("rigoroso"); },
    get description() { return translate("janelas_curtas_para_refinar_o_groove_e_a_precisao_no_met"); },
    get windowsText() { return translate("perfeito_30_ms_bom_70_ms_ruim_135_ms"); },
  },
};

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
};

export const DEFAULT_HIT_WINDOW_PRESET: HitWindowPresetId = "normal";

export type JudgmentDisplayMeta = {
  readonly label: string;
  readonly floater: string;
  readonly color: string;
};

export const JUDGMENT_DISPLAY: Record<Judgment, JudgmentDisplayMeta> = {
  perfect: {
    get label() { return translate("perfeito"); },
    floater: "PERFEITO",
    color: "#4ade80",
  },
  good: {
    get label() { return translate("bom"); },
    floater: "BOM",
    color: "#fbbf24",
  },
  poor: {
    get label() { return translate("ruim"); },
    floater: "RUIM",
    color: "#fb923c",
  },
  miss: {
    get label() { return translate("passou"); },
    floater: "PASSOU",
    color: "#f87171",
  },
};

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
