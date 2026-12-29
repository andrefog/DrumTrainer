import type { ReactNode } from "react";
import type { WaitCallPhase, WaitOutOfWindowHintKind, WaitStatus } from "../../engine/waitMode";
import type { BottomSheetFlow, NoteStyle, SheetDockPosition, SheetFormPref } from "../../prefs/uiPrefs";
import type { PieceId, VisualMode } from "../../types/score";

export type PlayStageContext = "game" | "practice" | "learn";

export type PlayStageCapabilities = {
  /** Show arcade score & multiplier (Game only; Practice/Learn focus on combo, accuracy, P/B/E, Δ ms). */
  readonly showArcadeScore: boolean;
  /** Show Marcar & Treinar controls on the auxiliary sheet (strictly Game + side dock only). */
  readonly showMarkAndTrain: boolean;
  /** Show the bottom 3D drum-piece dock when in 3D without bottom sheet. */
  readonly showBottomDrumDock: boolean;
  /** Filter 2D/3D lanes down to the active exercise's pieces (Practice/Learn). */
  readonly filterToActivePieces: boolean;
  /** Show internal ViewModeSwitch (3D/2D/Partitura), Aux Sheet toggle, and NoteStyleSwitch. */
  readonly showViewControls: boolean;
};

/**
 * Pure declarative capability matrix for `PlayStage`.
 * Centralizes context rules so views never scatter ad-hoc conditionals.
 */
export function resolvePlayStageCapabilities(
  context: PlayStageContext,
  sheetDock: SheetDockPosition,
  mode: VisualMode,
): PlayStageCapabilities {
  const isGame = context === "game";
  return {
    showArcadeScore: isGame,
    showMarkAndTrain: isGame && (sheetDock === "side" || mode === "staff"),
    showBottomDrumDock: mode === "rockband" && sheetDock !== "bottom",
    filterToActivePieces: !isGame,
    showViewControls: true,
  };
}

export type PlayStageTelemetry = {
  /** Primary song or exercise/measure title shown compactly in the telemetry strip. */
  readonly title?: string;
  /** Optional subtitle/range badge (e.g. "Comp. 1–2" or active song section). */
  readonly subtitle?: string;
  /** Current combo streak. */
  readonly combo: number;
  /** Accuracy percentage (0–100). */
  readonly accuracy: number;
  /** Number of judged notes (when 0, accuracy displays "—"). */
  readonly judgedCount?: number;
  readonly perfect: number;
  readonly good: number;
  readonly miss: number;
  /** Formatted timing offset text (e.g. "+12 ms" or "—"). */
  readonly msText: string;
  /** Arcade score (shown only when `capabilities.showArcadeScore` is true). */
  readonly score?: number;
  /** Arcade score multiplier (shown only when `capabilities.showArcadeScore` is true). */
  readonly multiplier?: number;
  /** Normalized timing needle in [-1, 1] (optional pro gauge in Game). */
  readonly timingGauge?: number;
};

export type PlayStageOutOfWindowHint = {
  readonly seq: number;
  readonly kind: WaitOutOfWindowHintKind;
  readonly label: string;
  readonly deltaMs: number | null;
};

export type PlayStagePracticeOverlay = {
  readonly status: WaitStatus;
  readonly callPhase: WaitCallPhase;
  readonly callPauseBeatsLeft: number;
  readonly callNextTurn: "listen" | "play" | null;
  readonly countInLabel: string | null;
  readonly armedPieces: readonly PieceId[];
  readonly armedWrongPiece: PieceId | null;
  readonly armedHintSeq: number;
  readonly pendingPieces: readonly PieceId[];
  readonly lastJudgmentWord: string;
  readonly lastJudgmentTone: string;
  readonly lastJudgmentOffset: string;
  readonly judgmentSeq: number;
  readonly outOfWindowHint: PlayStageOutOfWindowHint | null;
};

export type PlayStageViewControls = {
  readonly mode: VisualMode;
  readonly onMode: (mode: VisualMode) => void;
  readonly noteStyle: NoteStyle;
  readonly onNoteStyle: (style: NoteStyle) => void;
  readonly sheetDock: SheetDockPosition;
  readonly onSheetDock?: (dock: SheetDockPosition) => void;
  readonly bottomSheetFlow: BottomSheetFlow;
  readonly onBottomSheetFlow?: (flow: BottomSheetFlow) => void;
  readonly sheetForm: SheetFormPref;
  readonly onSheetForm?: (form: SheetFormPref) => void;
  readonly auxSheetOpen: boolean;
  readonly showAuxSheetToggle: boolean;
  readonly auxSheetLabel: string;
  readonly onToggleAuxSheet: () => void;
};

export type PlayStageSlots = {
  /** Optional lap/stars progress strip rendered cleanly inside the Play Area top HUD (Practice/Learn). */
  readonly progressSlot?: ReactNode;
  /** Optional overlays mounted over the stage (e.g. WaitBriefingCard, WaitResultCard, CountInOverlay). */
  readonly stageOverlay?: ReactNode;
};
