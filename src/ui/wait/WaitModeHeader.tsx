import { translate } from "../../i18n/runtime";
import {
  CALL_RESPONSE_PAUSE_IDS,
  CALL_RESPONSE_PAUSE_LABEL,
  PRACTICE_START_MODE_HINT,
  PRACTICE_START_MODE_IDS,
  PRACTICE_START_MODE_LABEL,
  WAIT_CHORD_MODE_HINT,
  WAIT_CHORD_MODE_IDS,
  WAIT_CHORD_MODE_LABEL,
  WAIT_DIFFICULTY_IDS,
  WAIT_DIFFICULTY_LABEL,
  type CallResponsePauseId,
  type PracticeStartMode,
  type WaitChordMode,
  type WaitDifficulty,
  type WaitStatus,
} from "../../engine/waitMode";
import type { NoteStyle } from "../../prefs/uiPrefs";
import type { ExperienceMode, ThemeId } from "../../theme/themes";
import { TourHelpButton } from "../../tour/TourHelpButton";
import { AudioOutputQuickControls } from "../AudioOutputQuickControls";
import { useAudioSession } from "../AudioSessionContext";
import { BackIcon, PauseIcon, PencilIcon, PlayIcon, SoundIcon } from "../toolIcons";
import { HandsIcon, MetronomeIcon, SpeakerOffIcon } from "../transportIcons";

export type WaitWarmupControls = {
  step: number;
  total: number;
  onNext: () => void;
};

type Props = {
  title: string;
  barRangeLabel: string;
  backLabel?: string;
  warmup?: WaitWarmupControls;
  handsActive?: boolean;
  handsAuto?: boolean;
  onToggleHands?: () => void;
  status: WaitStatus;
  bpm: number;
  targetBpm?: number;
  requireTargetToAdvance?: boolean;
  metronome: boolean;
  hasSongAudio?: boolean;
  songAudioEnabled?: boolean;
  onToggleSongAudio?: () => void;
  callResponse?: boolean;
  callResponsePause?: CallResponsePauseId;
  adaptiveTempo?: boolean;
  difficulty: WaitDifficulty;
  chordMode: WaitChordMode;
  startMode: PracticeStartMode;
  /** @deprecated Moved into `PlayStageHud` inside the unified Play Area. */
  noteStyle?: NoteStyle;
  experienceMode?: ExperienceMode;
  theme: ThemeId;
  onBack: () => void;
  onTogglePlay: () => void;
  onRestart: () => void;
  onBpmDelta: (delta: number) => void;
  onBpmReset: () => void;
  onToggleMetronome: () => void;
  onToggleCallResponse?: () => void;
  onCallResponsePause?: (next: CallResponsePauseId) => void;
  onToggleAdaptiveTempo?: () => void;
  onDifficulty: (next: WaitDifficulty) => void;
  onChordMode: (next: WaitChordMode) => void;
  onStartMode: (next: PracticeStartMode) => void;
  /** @deprecated Moved into `PlayStageHud` inside the unified Play Area. */
  onNoteStyle?: (next: NoteStyle) => void;
  onEditInStudio?: () => void;
};

export function WaitModeHeader({
  title,
  barRangeLabel,
  backLabel = translate("partitura_3"),
  warmup,
  handsActive = false,
  handsAuto = false,
  onToggleHands,
  status,
  bpm,
  targetBpm,
  requireTargetToAdvance = false,
  metronome,
  hasSongAudio = false,
  songAudioEnabled = false,
  onToggleSongAudio,
  callResponse = false,
  callResponsePause = "none",
  adaptiveTempo = false,
  difficulty,
  chordMode,
  startMode,
  experienceMode = "adult",
  theme,
  onBack,
  onTogglePlay,
  onRestart,
  onBpmDelta,
  onBpmReset,
  onToggleMetronome,
  onToggleCallResponse,
  onCallResponsePause,
  onToggleAdaptiveTempo,
  onDifficulty,
  onChordMode,
  onStartMode,
  onEditInStudio,
  onPauseForResync,
}: Props & { onPauseForResync?: () => void }) {
  const audioSession = useAudioSession();
  const running =
    status === "playing" ||
    status === "waiting" ||
    status === "counting_in" ||
    status === "armed";
  const backAria = backLabel.replace(/^[←\s]+/, "").trim() || translate("voltar");
  return (
    <header className="wm-header">
      <div className="wm-header-left">
        <button type="button" className="wm-back-btn icon-action-btn" aria-label={backAria} title={backAria} onClick={onBack}>
          <BackIcon />
        </button>
        <div className="wm-title-group" title={translate("msg_5b90dbe3", { title, barRangeLabel })}>
          <strong className="wm-title">{title}</strong>
          <span className="wm-range">{barRangeLabel}</span>
        </div>
        {warmup ? (
          <div className="wm-warmup-bar" role="group" aria-label={translate("progresso_do_aquecimento")}>
            <span className="wm-warmup-badge">
              ⚡ {warmup.step}/{warmup.total}
            </span>
            <button type="button" className="wm-warmup-next" onClick={warmup.onNext}>
              {warmup.step < warmup.total ? translate("proximo_2") : translate("concluir_2")}
            </button>
          </div>
        ) : null}
      </div>

      <div className="wm-header-transport">
        <button
          type="button"
          className={`wm-play-btn${running ? " is-running" : ""}`}
          aria-label={running ? translate("pausar") : translate("tocar")}
          title={running ? translate("pausar") : translate("tocar")}
          onClick={onTogglePlay}
        >
          {running ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button
          type="button"
          className="wm-icon-btn"
          aria-label={translate("reiniciar_trecho")}
          title={translate("reiniciar")}
          onClick={onRestart}
        >
          <RestartIcon />
        </button>
        <div className="wm-bpm" data-tour="train-tempo-visual" role="group" aria-label={translate("andamento_em_bpm")}>
          <button type="button" className="wm-bpm-btn" aria-label={translate("diminuir_bpm")} onClick={() => onBpmDelta(-5)}>
            −
          </button>
          <button
            type="button"
            className={`wm-bpm-val${requireTargetToAdvance && targetBpm != null && bpm < targetBpm ? " is-below-target" : ""}`}
            title={
              requireTargetToAdvance && targetBpm != null && bpm < targetBpm
                ? translate("abaixo_do_tempo_da_licao_bpm_clique_para_voltar_ao_bpm_a", { targetBpm })
                : translate("clique_para_voltar_ao_bpm_original")
            }
            onClick={onBpmReset}
          >
            {bpm} <small>{requireTargetToAdvance && targetBpm != null && bpm < targetBpm ? `/${targetBpm}` : "BPM"}</small>
          </button>
          <button type="button" className="wm-bpm-btn" aria-label={translate("aumentar_bpm")} onClick={() => onBpmDelta(5)}>
            +
          </button>
        </div>
        <button
          type="button"
          className={`wm-icon-btn${metronome ? " is-on" : ""}`}
          aria-label={translate("metronomo")}
          title={translate("metronomo")}
          aria-pressed={metronome}
          onClick={onToggleMetronome}
        >
          <MetronomeIcon size={20} />
        </button>
        {onToggleSongAudio ? (
          <button
            type="button"
            className={`wm-icon-btn${songAudioEnabled ? " is-on" : ""}`}
            aria-label={
              hasSongAudio
                ? songAudioEnabled
                  ? translate("desligar_audio_original_da_musica")
                  : translate("ligar_audio_original_da_musica")
                : songAudioEnabled
                  ? translate("desligar_audio_guia_da_bateria")
                  : translate("ligar_audio_guia_da_bateria")
            }
            title={
              hasSongAudio
                ? songAudioEnabled
                  ? translate("audio_original_da_musica_ligado")
                  : translate("audio_original_da_musica_desligado")
                : songAudioEnabled
                  ? translate("audio_guia_da_bateria_ligado")
                  : translate("audio_guia_da_bateria_desligado")
            }
            aria-pressed={songAudioEnabled}
            onClick={onToggleSongAudio}
          >
            {songAudioEnabled ? <SoundIcon /> : <SpeakerOffIcon size={20} />}
          </button>
        ) : null}
        {onToggleHands ? (
          <button
            type="button"
            className={`wm-icon-btn is-hands${handsActive ? " is-on" : ""}${handsAuto ? " is-auto" : ""}`}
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
            <HandsIcon experienceMode={experienceMode} theme={theme} size={experienceMode === "kids" ? 26 : 20} />
          </button>
        ) : null}
      </div>

      <div className="wm-header-controls">
        {onToggleCallResponse || onToggleAdaptiveTempo ? (
          <div className="wm-seg is-learnkit" role="group" aria-label={translate("recursos_de_treino_guiado")}>
            {onToggleCallResponse ? (
              <button
                type="button"
                className={callResponse ? "is-on" : ""}
                aria-pressed={callResponse}
                aria-label={translate("ouca_e_repita")}
                title={translate("ouca_e_repita_o_app_toca_a_frase_primeiro_e_depois_e_a_s")}
                onClick={onToggleCallResponse}
              >
                {translate("ouca_e_repita_2")}
              </button>
            ) : null}
            {onToggleAdaptiveTempo ? (
              <button
                type="button"
                className={adaptiveTempo ? "is-on" : ""}
                aria-pressed={adaptiveTempo}
                aria-label={translate("bpm_automatico")}
                title={translate("bpm_auto_sobe_a_velocidade_apos_2_voltas_boas_e_reduz_se")}
                onClick={onToggleAdaptiveTempo}
              >
                {translate("bpm_auto")}
              </button>
            ) : null}
          </div>
        ) : null}

        {callResponse && onCallResponsePause ? (
          <div className="wm-seg is-call-pause" role="group" aria-label={translate("pausa_entre_turnos")}>
            {CALL_RESPONSE_PAUSE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={callResponsePause === id ? "is-on" : ""}
                aria-pressed={callResponsePause === id}
                title={translate("pausa_entre_demonstracao_e_sua_vez", { v0: CALL_RESPONSE_PAUSE_LABEL[id] })}
                onClick={() => onCallResponsePause(id)}
              >
                {CALL_RESPONSE_PAUSE_LABEL[id]}
              </button>
            ))}
          </div>
        ) : null}

        <div
          className="wm-practice-modes-group"
          data-tour="train-practice-modes"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
        >
        <div className="wm-seg is-start-mode" role="group" aria-label={translate("modo_de_inicio_do_treino")}>
          {PRACTICE_START_MODE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={startMode === id ? "is-on" : ""}
              aria-pressed={startMode === id}
              title={PRACTICE_START_MODE_HINT[id]}
              onClick={() => onStartMode(id)}
            >
              {PRACTICE_START_MODE_LABEL[id]}
            </button>
          ))}
        </div>

        <div className="wm-seg" role="group" aria-label={translate("modo_de_pratica")}>
          {WAIT_CHORD_MODE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={chordMode === id ? "is-on" : ""}
              aria-pressed={chordMode === id}
              title={WAIT_CHORD_MODE_HINT[id]}
              onClick={() => onChordMode(id)}
            >
              {WAIT_CHORD_MODE_LABEL[id]}
            </button>
          ))}
        </div>
        </div>

        <div className="wm-seg" role="group" aria-label={translate("dificuldade_do_treino")}>
          {WAIT_DIFFICULTY_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className={difficulty === id ? "is-on" : ""}
              aria-pressed={difficulty === id}
              onClick={() => onDifficulty(id)}
            >
              {WAIT_DIFFICULTY_LABEL[id]}
            </button>
          ))}
        </div>

        {audioSession ? (
          <AudioOutputQuickControls
            outputProfile={audioSession.outputProfile}
            outputLatencyMs={audioSession.outputLatencyMs}
            onToggleOutputProfile={audioSession.toggleOutputProfile}
            onResyncSession={() => {
              onPauseForResync?.();
              audioSession.openResync(bpm);
            }}
            compactLabel
          />
        ) : null}
        {onEditInStudio ? (
          <button
            type="button"
            className="wm-edit-studio wm-icon-btn icon-action-btn"
            aria-label={translate("editar_no_estudio")}
            title={translate("editar_no_estudio")}
            onClick={onEditInStudio}
          >
            <PencilIcon />
          </button>
        ) : null}
        <TourHelpButton tourId="train" onBeforeStart={onPauseForResync} />
      </div>
    </header>
  );
}

function RestartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
      <path
        d="M5.5 11.5A6.5 6.5 0 1 1 7.4 16.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M5.2 6.5v5h5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
