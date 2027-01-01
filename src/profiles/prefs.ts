import { DEFAULT_JUDGE_DIFFICULTY, isJudgeDifficulty, type JudgeDifficultyId } from "../judge/difficulty";
import {
  DEFAULT_GHOST_NOTES_PREF,
  parseGhostNotesPref,
  type GhostNotesPref,
} from "../judge/ghostPolicy";
import {
  defaultTimingToleranceForKind,
  isTimingTolerance,
  type TimingToleranceId,
} from "../judge/hitWindows";
import type { CountInStyle } from "../train/countIn";
import { isCountInStyle } from "../train/countIn";
import { defaultThemeForExperienceMode, isValidHexColor, resolveThemeId, type ThemeId } from "../theme/themes";
import { PIECE_ORDER } from "../pieces/mapping";
import type { BottomSheetFlow, LaneLayoutMode, PracticeStartMode, SheetDockPosition } from "../prefs/uiPrefs";
import { parseCanvasPerformanceMode, type CanvasPerformanceMode } from "../render/canvasPerformance";
import type { PieceId, VisualMode } from "../types/score";
import type { FestivityChoice } from "../seasonal/registry";
import { isFestivityChoice } from "../seasonal/registry";
import type { RegionChoice } from "../region/region";
import { isRegionChoice } from "../region/region";

export type ProfileKind = "kid" | "adult";
export type PracticePlayMode = "wait" | "free";
export type ProfilePracticeStartMode = "countin" | "first_hit";
export type PracticeDifficultyPref = "beginner" | "intermediate" | "full";
export type ProfileViewMode = "3d" | "2d" | "staff";

export function practicePlayModeToChordMode(mode: PracticePlayMode): "together" | "free" {
  return mode === "free" ? "free" : "together";
}

export function chordModeToPracticePlayMode(mode: "together" | "free"): PracticePlayMode {
  return mode === "free" ? "free" : "wait";
}

export function practiceStartModeToWaitStartMode(mode: ProfilePracticeStartMode): PracticeStartMode {
  return mode === "first_hit" ? "first-hit" : "count-in";
}

export function waitStartModeToPracticeStartMode(mode: PracticeStartMode): ProfilePracticeStartMode {
  return mode === "first-hit" ? "first_hit" : "countin";
}

export function viewModeToVisualMode(mode: ProfileViewMode): VisualMode {
  if (mode === "2d") return "melodics";
  if (mode === "staff") return "staff";
  return "rockband";
}

export function visualModeToViewMode(mode: VisualMode): ProfileViewMode {
  if (mode === "melodics") return "2d";
  if (mode === "staff") return "staff";
  return "3d";
}

export type ProfilePrefs = {
  theme: ThemeId;
  pro: boolean;
  laneLayout: LaneLayoutMode;
  /** Canonical display mode persisted per profile (`3d | 2d | staff`), synced with `visualMode`. */
  viewMode: ProfileViewMode;
  visualMode: VisualMode;
  /** Auxiliary sheet dock position persisted per profile (`side | bottom`). */
  sheetDock: SheetDockPosition;
  /** Bottom auxiliary sheet flow persisted per profile (`rolling | paged`). */
  bottomSheetFlow: BottomSheetFlow;
  /** Game screen metronome toggle (completely independent from `practiceMetronomeEnabled`). */
  gameMetronomeEnabled: boolean;
  /** Legacy alias kept in sync with `gameMetronomeEnabled` for backwards compatibility. */
  metronome: boolean;
  /** Practice / Learn metronome toggle (completely independent from `gameMetronomeEnabled`). */
  practiceMetronomeEnabled: boolean;
  /** Practice / Learn rhythm mode (`wait` = Junto/Fixo, `free` = Livre). */
  practicePlayMode: PracticePlayMode;
  /** Practice / Learn start mode (`countin` = Contagem, `first_hit` = 1º toque). */
  practiceStartMode: ProfilePracticeStartMode;
  /** Practice / Learn Call-and-Response ("Ouça e Repita"). */
  practiceListenRepeat: boolean;
  /** Practice / Learn automatic tempo progression ("BPM Auto"). */
  practiceAutoBpm: boolean;
  /** Practice / Learn note density filter (`beginner | intermediate | full`). */
  practiceDifficulty: PracticeDifficultyPref;
  guide: boolean;
  hitSound: boolean;
  volume: number;
  latency: number;
  lastPresetId: string | null;
  /** Stick count-off before play, lessons, and loops that ask for one. */
  countIn: CountInStyle;
  /** Full-screen character that clicks the sticks. Numbers still show when this is off. */
  countInAnimation: boolean;
  /** Automático resolves by IP country, then the browser locale. */
  region: RegionChoice;
  /** Automático follows the festive calendar for the resolved region. */
  festivity: FestivityChoice;
  /** Legacy combined decorative effects flag (kept synchronized for backwards compatibility). */
  visualEffects: boolean;
  /** Show the side mascot HUD during gameplay (and summary result). */
  showSideMascot: boolean;
  /** Show star trails and hit impact particles along notes. */
  noteParticles: boolean;
  /** Show animated background elements for themes that support animations (e.g. Céu Divertido). */
  themeAnimations: boolean;
  /** Guitar Hero-style pulsing aura on 3D & 2D tracks when entering Rock streak state. */
  streakGlow: boolean;
  /** Canvas DPR/GPU performance preset ("auto" defaults to Tablet 1× on Android/touch, 1.5× on desktop). */
  performanceMode: CanvasPerformanceMode;
  /** Optional custom hex background color (`#rrggbb`) for sheet music paper; null inherits active theme. */
  sheetBgColor: string | null;
  /** 4-level hit-judgment difficulty (Orgulho da Mamãe -> El Estepario Siberiano). */
  judgeDifficulty: JudgeDifficultyId;
  /** Ghost-note handling: auto by level, optional, required, or hidden. */
  ghostNotes: GhostNotesPref;
  /** Configurable hit-window timing tolerance (`relaxed` / `normal` / `strict`). */
  timingTolerance: TimingToleranceId;
  /** Suppress weak pad-to-pad crosstalk and accidental hi-hat pedal chicks. */
  crosstalkFilter: boolean;
  /** When true (default), sticking uses universal R / L; when false, uses locale labels (D / E in pt-BR). */
  useUniversalStickingNotation: boolean;
  /** Left-handed kit mirroring (swaps R <-> L in presentation without mutating charts). */
  leftHanded: boolean;
  /** Default state of "Mãos (Auto)" when opening imported songs without explicit sticking. */
  autoStickingDefault: boolean;
  /** Track speed / highway & sheet zoom scale (0.8..2.0). */
  zoom: number;
  /** Whether to display the static groove reference card when available. */
  showGrooveCard: boolean;
  /** "Baterista Noob": smoothly adapts band playbackRate to follow a steady early/late drummer. */
  bandFollowDrummer: boolean;
  /** Explicitly enabled drum pieces persisted strictly per profile (never mutated by visual song-lane filtering). */
  enabledPieces: PieceId[];
};

export const AVATAR_CHOICES = ["🥁", "🎵", "⭐", "🐱", "🦁", "🚀", "🎸", "🌈"] as const;

export function defaultPrefs(kind: ProfileKind): ProfilePrefs {
  const kid = kind !== "adult";
  return {
    theme: defaultThemeForExperienceMode(kid ? "kids" : "adult"),
    pro: !kid,
    laneLayout: "song",
    viewMode: "3d",
    visualMode: "rockband",
    sheetDock: "side",
    bottomSheetFlow: "rolling",
    gameMetronomeEnabled: kid,
    metronome: kid,
    practiceMetronomeEnabled: true,
    practicePlayMode: "wait",
    practiceStartMode: "countin",
    practiceListenRepeat: false,
    practiceAutoBpm: false,
    practiceDifficulty: "full",
    guide: false,
    hitSound: true,
    volume: 0.85,
    latency: 0,
    lastPresetId: null,
    countIn: "classic",
    countInAnimation: kid,
    region: "auto",
    festivity: "auto",
    visualEffects: kid,
    showSideMascot: kid,
    noteParticles: kid,
    themeAnimations: kid,
    streakGlow: kid,
    performanceMode: "auto",
    sheetBgColor: null,
    judgeDifficulty: kid ? "mamae" : DEFAULT_JUDGE_DIFFICULTY,
    ghostNotes: DEFAULT_GHOST_NOTES_PREF,
    timingTolerance: defaultTimingToleranceForKind(kind),
    crosstalkFilter: true,
    useUniversalStickingNotation: true,
    leftHanded: false,
    autoStickingDefault: false,
    zoom: 1.2,
    showGrooveCard: true,
    bandFollowDrummer: false,
    enabledPieces: [...PIECE_ORDER],
  };
}

export function parseKind(value: unknown): ProfileKind {
  return value === "adult" ? "adult" : "kid";
}

export function sanitizeAvatar(value: unknown): string {
  if (typeof value !== "string") return "🥁";
  const trimmed = value.trim();
  if (!trimmed || [...trimmed].length > 8) return "🥁";
  return trimmed;
}

export function parsePrefs(value: unknown, kind: ProfileKind): ProfilePrefs {
  const base = defaultPrefs(kind);
  if (!isRecord(value)) return base;
  const theme: ThemeId = resolveThemeId(value.theme, base.theme);
  const viewMode: ProfileViewMode = isViewMode(value.viewMode)
    ? value.viewMode
    : isMode(value.visualMode)
      ? visualModeToViewMode(value.visualMode)
      : base.viewMode;
  const visualMode: VisualMode = viewModeToVisualMode(viewMode);
  const gameMetronomeEnabled =
    typeof value.gameMetronomeEnabled === "boolean"
      ? value.gameMetronomeEnabled
      : typeof value.metronome === "boolean"
        ? value.metronome
        : base.gameMetronomeEnabled;
  const practiceMetronomeEnabled =
    typeof value.practiceMetronomeEnabled === "boolean"
      ? value.practiceMetronomeEnabled
      : typeof value.metronome === "boolean"
        ? value.metronome
        : base.practiceMetronomeEnabled;
  return {
    theme,
    pro: typeof value.pro === "boolean" ? value.pro : base.pro,
    laneLayout: value.laneLayout === "kit" ? "kit" : "song",
    viewMode,
    visualMode,
    sheetDock: value.sheetDock === "bottom" ? "bottom" : value.sheetDock === "side" ? "side" : base.sheetDock,
    bottomSheetFlow:
      value.bottomSheetFlow === "paged"
        ? "paged"
        : value.bottomSheetFlow === "rolling"
          ? "rolling"
          : base.bottomSheetFlow,
    gameMetronomeEnabled,
    metronome: gameMetronomeEnabled,
    practiceMetronomeEnabled,
    practicePlayMode: parsePracticePlayMode(value.practicePlayMode, base.practicePlayMode),
    practiceStartMode: parsePracticeStartMode(value.practiceStartMode, base.practiceStartMode),
    practiceListenRepeat:
      typeof value.practiceListenRepeat === "boolean"
        ? value.practiceListenRepeat
        : base.practiceListenRepeat,
    practiceAutoBpm:
      typeof value.practiceAutoBpm === "boolean" ? value.practiceAutoBpm : base.practiceAutoBpm,
    practiceDifficulty: parsePracticeDifficulty(value.practiceDifficulty, base.practiceDifficulty),
    guide: typeof value.guide === "boolean" ? value.guide : base.guide,
    hitSound: typeof value.hitSound === "boolean" ? value.hitSound : base.hitSound,
    volume: clamp(value.volume, 0, 1, base.volume),
    latency: clamp(value.latency, -100, 100, base.latency),
    lastPresetId: typeof value.lastPresetId === "string" && value.lastPresetId ? value.lastPresetId : null,
    countIn: isCountInStyle(value.countIn) ? value.countIn : base.countIn,
    countInAnimation: typeof value.countInAnimation === "boolean" ? value.countInAnimation : base.countInAnimation,
    region: isRegionChoice(value.region) ? value.region : base.region,
    festivity: isFestivityChoice(value.festivity) ? value.festivity : base.festivity,
    visualEffects: typeof value.visualEffects === "boolean" ? value.visualEffects : base.visualEffects,
    showSideMascot:
      typeof value.showSideMascot === "boolean" ? value.showSideMascot : base.showSideMascot,
    noteParticles:
      typeof value.noteParticles === "boolean"
        ? value.noteParticles
        : typeof value.visualEffects === "boolean"
          ? value.visualEffects
          : base.noteParticles,
    themeAnimations:
      typeof value.themeAnimations === "boolean"
        ? value.themeAnimations
        : typeof value.visualEffects === "boolean"
          ? value.visualEffects
          : base.themeAnimations,
    streakGlow: typeof value.streakGlow === "boolean" ? value.streakGlow : base.streakGlow,
    performanceMode: parseCanvasPerformanceMode(value.performanceMode, base.performanceMode),
    sheetBgColor: isValidHexColor(value.sheetBgColor) ? value.sheetBgColor.trim().toLowerCase() : null,
    judgeDifficulty: isJudgeDifficulty(value.judgeDifficulty) ? value.judgeDifficulty : base.judgeDifficulty,
    ghostNotes: parseGhostNotesPref(value.ghostNotes, base.ghostNotes),
    timingTolerance: isTimingTolerance(value.timingTolerance) ? value.timingTolerance : base.timingTolerance,
    crosstalkFilter: typeof value.crosstalkFilter === "boolean" ? value.crosstalkFilter : base.crosstalkFilter,
    useUniversalStickingNotation:
      typeof value.useUniversalStickingNotation === "boolean"
        ? value.useUniversalStickingNotation
        : base.useUniversalStickingNotation,
    leftHanded: typeof value.leftHanded === "boolean" ? value.leftHanded : base.leftHanded,
    autoStickingDefault:
      typeof value.autoStickingDefault === "boolean" ? value.autoStickingDefault : base.autoStickingDefault,
    zoom: Math.round(clamp(value.zoom, 0.8, 2, base.zoom) * 10) / 10,
    showGrooveCard: typeof value.showGrooveCard === "boolean" ? value.showGrooveCard : base.showGrooveCard,
    bandFollowDrummer:
      typeof value.bandFollowDrummer === "boolean" ? value.bandFollowDrummer : base.bandFollowDrummer,
    enabledPieces: parseEnabledPieces(value.enabledPieces),
  };
}

const VALID_PIECE_SET = new Set<string>(PIECE_ORDER);

export function parseEnabledPieces(value: unknown): PieceId[] {
  if (!Array.isArray(value)) return [...PIECE_ORDER];
  const seen = new Set<PieceId>();
  for (const item of value) {
    if (typeof item === "string" && VALID_PIECE_SET.has(item)) {
      seen.add(item as PieceId);
    }
  }
  if (seen.size === 0) return [...PIECE_ORDER];
  return PIECE_ORDER.filter((id) => seen.has(id));
}

function isMode(value: unknown): value is VisualMode {
  return value === "rockband" || value === "melodics" || value === "staff";
}

function isViewMode(value: unknown): value is ProfileViewMode {
  return value === "3d" || value === "2d" || value === "staff";
}

function parsePracticePlayMode(value: unknown, fallback: PracticePlayMode): PracticePlayMode {
  if (value === "wait" || value === "together") return "wait";
  if (value === "free") return "free";
  return fallback;
}

function parsePracticeStartMode(
  value: unknown,
  fallback: ProfilePracticeStartMode,
): ProfilePracticeStartMode {
  if (value === "countin" || value === "count-in") return "countin";
  if (value === "first_hit" || value === "first-hit") return "first_hit";
  return fallback;
}

function parsePracticeDifficulty(
  value: unknown,
  fallback: PracticeDifficultyPref,
): PracticeDifficultyPref {
  if (value === "beginner" || value === "intermediate" || value === "full") return value;
  return fallback;
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
