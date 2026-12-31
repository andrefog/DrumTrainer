import { translate } from "../i18n/runtime";
import { SEPARATION_WAKE_LOCK_TIP } from "../separate/separationToasts";

export type SeparationProgressBalloonProps = {
  detail: string;
  progress: number;
  inMidiMode: boolean;
  onPlayMidiNow: () => void;
  onCancel: () => void;
};

/**
 * Non-blocking separation progress balloon anchored in the gameplay stage.
 * Keeps gameplay & MIDI Mix interactive while HTDemucs separates stems in the background.
 */
export function SeparationProgressBalloon({
  detail,
  progress,
  inMidiMode,
  onPlayMidiNow,
  onCancel,
}: SeparationProgressBalloonProps) {
  const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const pct = Math.round(clamped * 100);
  const label = detail || translate("separando_trilhas");

  return (
    <aside
      className="sep-balloon"
      role="status"
      aria-live="polite"
      aria-label={translate("progresso_da_separacao_de_trilhas")}
      data-screen="separate-progress"
    >
      <div className="sep-balloon-head">
        <span className="sep-balloon-title">{label}</span>
        {pct > 0 ? <span className="sep-balloon-pct">{pct}%</span> : null}
      </div>
      <div
        className="sep-balloon-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={translate("progresso_da_separacao")}
      >
        <div
          className={`sep-balloon-fill${pct === 0 ? " is-indeterminate" : ""}`}
          style={pct > 0 ? { width: `${pct}%` } : undefined}
        />
      </div>
      <p className="sep-balloon-tip">{SEPARATION_WAKE_LOCK_TIP()}</p>
      <div className="sep-balloon-actions">
        {!inMidiMode ? (
          <button
            type="button"
            className="sep-balloon-midi"
            onClick={onPlayMidiNow}
          >
            {translate("tocar_em_midi_agora")}
          </button>
        ) : (
          <span className="sep-balloon-midi-active">{translate("tocando_em_midi")}</span>
        )}
        <button
          type="button"
          className="sep-balloon-cancel"
          aria-label={translate("cancelar_separacao_de_trilhas")}
          title={translate("cancelar_separacao")}
          onClick={onCancel}
        >
          {translate("cancelar")}
        </button>
      </div>
    </aside>
  );
}
