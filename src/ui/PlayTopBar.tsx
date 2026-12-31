import { translate } from "../i18n/runtime";
import type { ReactNode } from "react";
import type { AudioOutputProfileId } from "../audio/outputLatency";
import { useFullscreen, type FullscreenState } from "../hooks/useFullscreen";
import type { JudgeDifficultyId } from "../judge/difficulty";
import { resolveLoopMode, spanPreview, toggleLoop, type LoopMarks } from "../train/loop";
import { AudioOutputQuickControls } from "./AudioOutputQuickControls";
import { HitTraceTopBarBlock, useHitTraceSnapshot } from "./HitTraceControls";
import {
  BackIcon,
  Maximize2Icon,
  MenuIcon,
  Minimize2Icon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  StopIcon,
} from "./toolIcons";
import { HandsIcon, LoopIcon, MetronomeIcon, NoteIcon } from "./transportIcons";
import { BpmStepper } from "./BpmStepper";
import { DifficultyPicker } from "./DifficultyPicker";
import { FavoriteStarIcon } from "./SongShelfPanel";
import { TourHelpButton } from "../tour/TourHelpButton";
import type { ExperienceMode, ThemeId } from "../theme/themes";
import type { VisualMode } from "../types/score";

export function PlayTopBar({
  title,
  hasDynamics = false,
  isFavorite,
  onToggleFavorite,
  canEdit,
  canForkCopy = false,
  judgeDifficulty,
  onJudgeDifficulty,
  outputProfile,
  outputLatencyMs = 0,
  onToggleOutputProfile,
  onResyncSession,
  playing,
  countIn,
  loop,
  loopError,
  songBpm,
  rate,
  freeBpm,
  hasAudio,
  metronome,
  experienceMode = "adult",
  theme = "studio-light",
  handsActive = false,
  handsAuto = false,
  onToggleHands,
  compact = false,
  onMenu,
  onEdit,
  onForkCopy,
  onReturnToEditor,
  onPlay,
  onStop,
  onLoop,
  onTempo,
  onMetronome,
  mixer,
  fullscreen,
}: {
  title: string;
  hasDynamics?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  canEdit: boolean;
  canForkCopy?: boolean;
  judgeDifficulty: JudgeDifficultyId;
  onJudgeDifficulty: (next: JudgeDifficultyId) => void;
  outputProfile?: AudioOutputProfileId;
  outputLatencyMs?: number;
  onToggleOutputProfile?: () => void;
  onResyncSession?: () => void;
  playing: boolean;
  countIn: boolean;
  loop: LoopMarks;
  loopError: string;
  songBpm: number;
  rate: number;
  freeBpm: number;
  hasAudio: boolean;
  metronome: boolean;
  experienceMode?: ExperienceMode;
  theme?: ThemeId;
  handsActive?: boolean;
  handsAuto?: boolean;
  onToggleHands?: () => void;
  /** @deprecated Moved into `PlayStageHud` inside the Play Area. Kept optional for compatibility. */
  mode?: VisualMode;
  /** @deprecated Moved into `PlayStageHud`. */
  scoreOpen?: boolean;
  /** @deprecated Moved into `PlayStageHud`. */
  scoreLabel?: string;
  /** @deprecated Moved into `PlayStageHud`. */
  showScoreToggle?: boolean;
  compact?: boolean;
  onMenu: () => void;
  onEdit?: () => void;
  onForkCopy?: () => void;
  onReturnToEditor?: () => void;
  onPlay: () => void;
  onStop: () => void;
  onLoop: (marks: LoopMarks, error: string) => void;
  onTempo: (bpm: number, rate: number) => void;
  onMetronome: (on: boolean) => void;
  /** @deprecated Moved into `PlayStageHud`. */
  onMode?: (mode: VisualMode) => void;
  /** @deprecated Moved into `PlayStageHud`. */
  onToggleScore?: () => void;
  mixer: ReactNode;
  fullscreen?: Pick<FullscreenState, "isSupported" | "isFullscreen" | "toggleFullscreen">;
}) {
  const autoFullscreen = useFullscreen();
  const fs = fullscreen ?? autoFullscreen;
  const traceSnap = useHitTraceSnapshot();
  const loopMode = resolveLoopMode(loop);
  const passage = spanPreview(loop) != null;
  const loopLabel =
    loopMode === "ab"
      ? translate("loop_do_trecho_a_b_ativo")
      : loopMode === "full-song"
        ? translate("loop_da_musica_inteira_ativo")
        : passage
          ? translate("ativar_loop_do_trecho_a_b")
          : translate("ativar_loop_da_musica_inteira");
  const loopTitle =
    loopMode === "full-song"
      ? translate("loop_da_musica_inteira_ativo_reinicio_automatico")
      : loopLabel;
  const playLabel = countIn ? translate("contagem") : playing ? translate("pausar") : translate("tocar");
  return (
    <header
      className="play-top"
      data-screen="topbar"
      data-compact={compact ? "1" : "0"}
      data-trace-mode={traceSnap.enabled ? "1" : "0"}
    >
      <div className="top-left">
        <button
          type="button"
          className="round-btn"
          data-tone="blue"
          data-tour="game-menu-button"
          aria-label={translate("menu")}
          title={translate("menu")}
          onClick={onMenu}
        >
          <MenuIcon />
        </button>
        {onReturnToEditor ? (
          <button
            type="button"
            className="round-btn"
            aria-label={translate("voltar_ao_editor")}
            title={translate("voltar_ao_editor")}
            onClick={onReturnToEditor}
          >
            <BackIcon />
          </button>
        ) : null}
        <div className="song-stack">
          <div className="song-pill">
            <button type="button" className="song-pill-main" title={title} onClick={onMenu}>
              <NoteIcon size={18} />
              <span>{title}</span>
              {hasDynamics ? (
                <span className="song-dynamics-badge" title={translate("dinamica")}>
                  {translate("dinamica")}
                </span>
              ) : null}
            </button>
            {onToggleFavorite ? (
              <button
                type="button"
                className={`song-fav-btn${isFavorite ? " is-on" : ""}`}
                aria-label={isFavorite ? translate("remover_dos_favoritos") : translate("adicionar_aos_favoritos")}
                title={isFavorite ? translate("remover_dos_favoritos") : translate("favoritar_musica")}
                aria-pressed={Boolean(isFavorite)}
                onClick={onToggleFavorite}
              >
                <FavoriteStarIcon filled={Boolean(isFavorite)} size={16} />
              </button>
            ) : null}
            {(canForkCopy && onForkCopy) || (canEdit && onEdit) ? (
              <button
                type="button"
                className="song-edit"
                aria-label={translate("editar_no_estudio")}
                title={translate("editar_no_estudio")}
                onClick={onForkCopy ?? onEdit}
              >
                <PencilIcon />
              </button>
            ) : null}
          </div>
          <div className="song-sub-row">
            <DifficultyPicker value={judgeDifficulty} onChange={onJudgeDifficulty} variant="topbar" />
            {outputProfile && onToggleOutputProfile ? (
              <AudioOutputQuickControls
                outputProfile={outputProfile}
                outputLatencyMs={outputLatencyMs}
                onToggleOutputProfile={onToggleOutputProfile}
                onResyncSession={onResyncSession}
                compactLabel={compact}
              />
            ) : null}
          </div>
        </div>
      </div>
      <div className="top-center" data-tour="game-transport">
        <div className="transport-group">
          <button
            type="button"
            className="round-btn play-btn candy-btn"
            aria-label={playLabel}
            title={playLabel}
            onClick={onPlay}
          >
            {playing && !countIn ? <PauseIcon /> : <PlayIcon />}
          </button>
          <div className="transport-stack">
            <div className="transport-side">
              <button
                type="button"
                className="round-btn stop-btn candy-btn"
                aria-label={translate("parar")}
                title={translate("parar")}
                onClick={onStop}
              >
                <StopIcon />
              </button>
              <button
                type="button"
                className={`round-btn loop-btn${loop.enabled ? " is-on candy-btn" : " candy-pill-white"}`}
                aria-label={loopLabel}
                title={loopTitle}
                data-loop-mode={loopMode}
                aria-pressed={loop.enabled}
                onClick={() => {
                  const result = toggleLoop(loop);
                  onLoop(result.marks, result.error ?? "");
                }}
              >
                <LoopIcon size={18} />
                {passage ? <span className="loop-ab">AB</span> : null}
              </button>
            </div>
            <BpmStepper songBpm={songBpm} rate={rate} freeBpm={freeBpm} hasAudio={hasAudio} onTempo={onTempo} />
          </div>
        </div>
        {loopError ? <p className="transport-error" role="status">{loopError}</p> : null}
      </div>
      <HitTraceTopBarBlock />
      <div className="top-right">
        <div className="top-right-row">
          <button
            type="button"
            className={`round-btn is-metro${metronome ? " is-on" : ""}`}
            aria-label={translate("metronomo")}
            title={translate("metronomo")}
            aria-pressed={metronome}
            onClick={() => onMetronome(!metronome)}
          >
            <MetronomeIcon />
          </button>
          {onToggleHands ? (
            <button
              type="button"
              className={`round-btn is-hands${handsActive ? " is-on" : ""}${handsAuto ? " is-auto" : ""}`}
              aria-label={
                handsAuto
                  ? handsActive
                    ? translate("desativar_indicacao_automatica_de_maos")
                    : translate("ativar_indicacao_automatica_de_maos")
                  : handsActive
                    ? translate("ocultar_indicacao_de_maos")
                    : translate("mostrar_indicacao_de_maos")
              }
              title={handsAuto ? translate("maos_auto") : translate("indicacao_de_maos")}
              aria-pressed={handsActive}
              onClick={onToggleHands}
            >
              <HandsIcon experienceMode={experienceMode} theme={theme} size={experienceMode === "kids" ? 28 : 22} />
            </button>
          ) : null}
          {mixer}
          {fs.isSupported ? (
            <button
              type="button"
              className={`round-btn fullscreen-btn${fs.isFullscreen ? " is-on" : ""}`}
              data-action="fullscreen"
              aria-label={fs.isFullscreen ? translate("sair_da_tela_cheia") : translate("entrar_em_tela_cheia")}
              title={fs.isFullscreen ? translate("sair_da_tela_cheia") : translate("tela_cheia")}
              aria-pressed={fs.isFullscreen}
              onClick={() => void fs.toggleFullscreen()}
            >
              {fs.isFullscreen ? <Minimize2Icon /> : <Maximize2Icon />}
            </button>
          ) : null}
          <TourHelpButton tourId="game" className="round-btn" />
        </div>
      </div>
    </header>
  );
}
