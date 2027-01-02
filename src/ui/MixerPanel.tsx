import { translate } from "../i18n/runtime";
import { DIFFICULTY_LABELS, type Difficulty } from "../import/drumMap";
import type { ImportTrack } from "../import/session";
import type { ListenMode } from "../audio/mixRows";
import { separateButtonLabel, type CheckpointSummary } from "../separate/checkpoint";
import { OffsetMsControl } from "./OffsetMsControl";

const AUDIO_ACCEPT = ".mp3,.ogg,.opus,.wav,.flac,.m4a,audio/mpeg,audio/ogg,audio/wav";

export function MixerPanel({
  difficulties,
  difficulty,
  tracks,
  track,
  listenMode,
  listenOptions,
  separatePhase,
  separateDetail,
  separateHint,
  separateBlocked,
  resumeCheckpoint,
  canSeparate,
  backingName,
  audioOn,
  offsetMs,
  note,
  error,
  onDifficulty,
  onTrack,
  onListen,
  onSeparate,
  onCancelSeparate,
  onLoad,
  onShift: _onShift,
  onOffset,
  onTest,
}: {
  difficulties: Difficulty[];
  difficulty: Difficulty;
  tracks: ImportTrack[];
  track: number;
  listenMode: ListenMode;
  listenOptions: { id: ListenMode; label: string }[];
  separatePhase: string;
  separateDetail: string;
  separateHint: string;
  separateBlocked: string;
  resumeCheckpoint?: Pick<CheckpointSummary, "completedSegments" | "totalSegments"> | null;
  canSeparate: boolean;
  backingName: string;
  audioOn: boolean;
  offsetMs: number;
  note: string;
  error: string;
  onDifficulty: (id: Difficulty) => void;
  onTrack: (index: number) => void;
  onListen: (mode: ListenMode) => void;
  onSeparate: () => void;
  onCancelSeparate?: () => void;
  onLoad: (file: File) => void;
  onShift?: (delta: number) => void;
  onOffset: (ms: number) => void;
  onTest: () => void;
}) {
  void _onShift;
  const separating = separatePhase === "download" || separatePhase === "separate";
  const progress = separating ? separateDetail || translate("separando_trilhas") : "";
  return (
    <div className="drawer-body" data-screen="mixer" aria-label={translate("mix_demucs")}>
      {difficulties.length > 0 ? (
        <label className="slider-row">
          {translate("dificuldade")}
          <select aria-label={translate("dificuldade")} value={difficulty} onChange={(event) => onDifficulty(event.target.value as Difficulty)}>
            {difficulties.map((id) => (
              <option key={id} value={id}>{DIFFICULTY_LABELS[id]}</option>
            ))}
          </select>
        </label>
      ) : null}
      {tracks.length > 1 ? (
        <label className="slider-row">
          {translate("faixa")}
          <select aria-label={translate("faixa")} value={track} onChange={(event) => onTrack(Number(event.target.value))}>
            {tracks.map((item) => (
              <option key={item.index} value={item.index}>
                {item.name}
                {item.noteCount ? ` · ${item.noteCount}` : ""}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {listenOptions.length > 1 ? (
        <label className="slider-row">
          {translate("audio")}
          <select aria-label={translate("audio")} value={listenMode} onChange={(event) => onListen(event.target.value as ListenMode)}>
            {listenOptions.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="choice-row">
        <label className="btn">
          {translate("carregar_audio")}
          <input
            type="file"
            hidden
            accept={AUDIO_ACCEPT}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) onLoad(file);
            }}
          />
        </label>
        <button type="button" className="btn primary" disabled={!canSeparate || separating} onClick={onSeparate}>
          {separateButtonLabel(separating, resumeCheckpoint)}
        </button>
        {separating && onCancelSeparate ? (
          <button type="button" className="btn" onClick={onCancelSeparate}>
            {translate("cancelar")}
          </button>
        ) : null}
      </div>
      {backingName ? <p className="drawer-hint">{backingName}</p> : null}
      {separateBlocked ? <p className="drawer-hint" role="status">{separateBlocked}</p> : null}
      {separateHint ? <p className="drawer-hint" role="status">{separateHint}</p> : null}
      {progress ? <p className="drawer-hint" role="status">{progress}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {audioOn ? (
        <div className="sync-box">
          <h3>{translate("sincronizar_audio")}</h3>
          <p className="drawer-hint">{translate("ajuste_por_musica_ate_a_batida_coincidir_com_a_partitura")}</p>
          <OffsetMsControl
            label={translate("deslocamento")}
            ariaLabel={translate("deslocamento_do_audio_em_milissegundos")}
            value={offsetMs}
            min={-2000}
            max={2000}
            resetValue={0}
            resetLabel={translate("zerar")}
            onChange={(nextMs) => {
              if (nextMs !== offsetMs) onOffset(nextMs);
            }}
            headerAction={
              <button type="button" className="btn tiny" onClick={onTest}>
                {translate("testar")}
              </button>
            }
          />
          {note ? <p className="drawer-hint">{note}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
