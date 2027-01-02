import { memo, type ReactNode } from "react";
import { translate } from "../../i18n/runtime";
import type { ExperienceMode, ThemeId } from "../../theme/themes";
import { formatHudScore } from "../hudFeedback";
import { NoteStyleSwitch } from "../NoteStyleSwitch";
import { StaffVisibilityIcon } from "../toolIcons";
import { ViewModeSwitch } from "../ViewModeSwitch";
import type {
  PlayStageCapabilities,
  PlayStageContext,
  PlayStageTelemetry,
  PlayStageViewControls,
} from "./types";

type Props = {
  context: PlayStageContext;
  capabilities: PlayStageCapabilities;
  telemetry?: PlayStageTelemetry;
  viewControls: PlayStageViewControls;
  experienceMode: ExperienceMode;
  theme: ThemeId;
  /** Optional slot for Practice/Learn lap & star progress strip integrated cleanly in the HUD. */
  progressSlot?: ReactNode;
  /** Compact layout flag on low-height / narrow screens. */
  compact?: boolean;
  /** Attach `data-tour="game-combo-hud"` to the left telemetry block when no separate mascot HUD owns it. */
  comboTourTarget?: boolean;
};

/**
 * Unified internal top bar inside `PlayStage`:
 * - Left: live telemetry adapted to `"game"` (score, combo, mult, %, P/B/E, Δ ms, title) vs.
 *   `"practice" | "learn"` (combo, %, P/B/E, Δ ms, title + optional lap/stars progress slot).
 * - Right: Play Area display controls (`NoteStyleSwitch`, `3D | 2D | Partitura`, Auxiliary Sheet toggle),
 *   available identically across Game, Practice, and Learn.
 */
export const PlayStageHud = memo(function PlayStageHud({
  context,
  capabilities,
  telemetry,
  viewControls,
  experienceMode,
  theme,
  progressSlot,
  compact = false,
  comboTourTarget = false,
}: Props) {
  const isGame = context === "game";
  const showNoteStyle = viewControls.mode !== "staff";
  const accuracyText =
    telemetry == null
      ? "—"
      : telemetry.judgedCount != null && telemetry.judgedCount === 0
        ? "—"
        : `${telemetry.accuracy}%`;

  return (
    <div
      className={`play-stage-bar is-ctx-${context}${compact ? " is-compact" : ""}`}
      data-play-stage-hud={context}
      data-experience-mode={experienceMode}
    >
      <div className="play-stage-bar-left">
        {telemetry ? (
          <div
            className="play-stage-telemetry"
            data-stage-telemetry={context}
            data-tour={comboTourTarget ? "game-combo-hud" : undefined}
          >
            {capabilities.showArcadeScore && telemetry.score != null ? (
              <span className="ps-stat ps-score" data-telemetry-field="score" title={translate("pontuacao")}>
                <strong>{formatHudScore(telemetry.score)}</strong>
                {telemetry.multiplier != null ? (
                  <small className="ps-mult" data-telemetry-field="multiplier">
                    {telemetry.multiplier}×
                  </small>
                ) : null}
              </span>
            ) : null}

            <span
              className={`ps-stat ps-combo${telemetry.combo >= 4 ? " is-hot" : ""}`}
              data-telemetry-field="combo"
              title={translate("combo")}
            >
              <strong>{telemetry.combo}×</strong>
            </span>

            <span className="ps-stat ps-acc" data-telemetry-field="accuracy" title={translate("precisao")}>
              {accuracyText}
            </span>

            <span className="ps-counts" aria-label={translate("contadores_de_acertos")}>
              <span className="ps-count is-perfect" title={translate("perfeito")}>
                <small>P</small> {telemetry.perfect}
              </span>
              <span className="ps-count is-good" title={translate("bom")}>
                <small>B</small> {telemetry.good}
              </span>
              <span
                className="ps-count is-miss"
                title={experienceMode === "kids" ? translate("escapou") : translate("passou")}
                aria-label={`${experienceMode === "kids" ? translate("escapou") : translate("passou")}: ${telemetry.miss}`}
              >
                <small aria-hidden="true">✕</small> {telemetry.miss}
              </span>
            </span>

            <span className="ps-stat ps-ms" data-telemetry-field="ms" title={translate("desvio_medio_de_tempo")}>
              {telemetry.msText || "—"}
            </span>

            {telemetry.title ? (
              <span className="ps-title" title={telemetry.subtitle ? `${telemetry.title} · ${telemetry.subtitle}` : telemetry.title}>
                <span className="ps-title-name">{telemetry.title}</span>
                {telemetry.subtitle ? <small className="ps-title-sub">{telemetry.subtitle}</small> : null}
              </span>
            ) : null}
          </div>
        ) : null}

        {progressSlot ? <div className="play-stage-progress-slot">{progressSlot}</div> : null}
      </div>

      {capabilities.showViewControls ? (
        <div
          className="play-stage-bar-right"
          data-tour={isGame ? "game-view-train" : "play-view-controls"}
          data-stage-view-controls="1"
          role="group"
          aria-label={translate("controles_de_visualizacao_do_palco")}
        >
          {showNoteStyle ? (
            <div className="play-stage-note-style">
              <NoteStyleSwitch
                noteStyle={viewControls.noteStyle}
                theme={theme}
                onChange={viewControls.onNoteStyle}
              />
            </div>
          ) : null}

          <ViewModeSwitch mode={viewControls.mode} onMode={viewControls.onMode} />

          {viewControls.showAuxSheetToggle ? (
            <button
              type="button"
              className={`round-btn play-stage-sheet-btn${viewControls.auxSheetOpen ? " is-on" : ""}`}
              data-stage-aux-toggle="1"
              aria-label={viewControls.auxSheetLabel}
              title={viewControls.auxSheetLabel}
              aria-pressed={viewControls.auxSheetOpen}
              onClick={viewControls.onToggleAuxSheet}
            >
              <StaffVisibilityIcon visible={viewControls.auxSheetOpen} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
