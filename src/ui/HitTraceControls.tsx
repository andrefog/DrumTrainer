import { translate } from "../i18n/runtime";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { hitTrace, type HitTraceSnapshot } from "../debug/hitTrace";
import { ClearIcon, CloseIcon, ExportIcon, RecordIcon, StopIcon } from "./toolIcons";

export function useHitTraceSnapshot(): HitTraceSnapshot {
  return useSyncExternalStore(hitTrace.subscribe, hitTrace.getSnapshot, hitTrace.getSnapshot);
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback below */
  }
  try {
    if (typeof document === "undefined") return false;
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function downloadJsonFile(json: string) {
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
    "-",
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `drumtrainer-trace-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Dedicated Trace control block placed inside PlayTopBar right between
 * the transport group (Play/Stop/Loop) and the right tools block (Metronome/Hands/3D/2D/Sheet)
 * whenever Trace Mode is enabled.
 */
export function HitTraceTopBarBlock() {
  const snap = useHitTraceSnapshot();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!snap.enabled) return null;

  const hasEvents = snap.eventCount > 0;

  const handleCopy = async () => {
    const nativeStats = await hitTrace.refreshNativeStats();
    const ok = await copyTextToClipboard(hitTrace.formatSummaryText(25, nativeStats));
    if (ok) setCopied(true);
  };

  const handleDownload = async () => {
    const nativeStats = await hitTrace.refreshNativeStats();
    downloadJsonFile(hitTrace.exportJson(nativeStats));
  };

  return (
    <div
      className={`top-trace${snap.recording ? " is-recording" : ""}`}
      role="group"
      aria-label={translate("controles_do_modo_trace")}
      data-screen="top-trace"
    >
      <span className="top-trace-tag" title={translate("eventos_capturados_no_trace")}>
        <span className="top-trace-dot" aria-hidden="true" />
        <span>{translate("trace")}</span>
        <strong>{snap.eventCount}</strong>
      </span>
      <button
        type="button"
        className={`top-trace-btn${snap.recording ? " is-stop" : " is-rec"}`}
        aria-pressed={snap.recording}
        aria-label={snap.recording ? translate("parar_de_gravar_trace") : translate("comecar_a_gravar_trace")}
        title={snap.recording ? translate("parar_de_gravar_trace") : translate("comecar_a_gravar_trace")}
        onClick={() => hitTrace.toggle()}
      >
        {snap.recording ? <StopIcon /> : <RecordIcon />}
        <span>{snap.recording ? translate("parar") : translate("gravar")}</span>
      </button>
      <button
        type="button"
        className="top-trace-btn is-icon"
        disabled={!hasEvents}
        aria-label={translate("limpar_trace")}
        title={translate("limpar_trace")}
        onClick={() => hitTrace.clear()}
      >
        <ClearIcon />
      </button>
      <button
        type="button"
        className="top-trace-btn"
        disabled={!hasEvents}
        aria-label={translate("copiar_resumo_do_trace")}
        title={translate("copiar_resumo_do_trace")}
        onClick={() => void handleCopy()}
      >
        <span>{copied ? translate("copiado") : translate("copiar")}</span>
      </button>
      <button
        type="button"
        className="top-trace-btn is-icon"
        disabled={!hasEvents}
        aria-label={translate("baixar_json_do_trace")}
        title={translate("baixar_json_do_trace")}
        onClick={() => void handleDownload()}
      >
        <ExportIcon />
      </button>
      <button
        type="button"
        className="top-trace-btn is-icon is-close"
        aria-label={translate("desativar_modo_trace")}
        title={translate("desativar_modo_trace")}
        onClick={() => hitTrace.setEnabled(false)}
      >
        <CloseIcon />
      </button>
    </div>
  );
}

/**
 * Compact MIDI -> Filter -> Judgment trace controls rendered inside Dispositivo -> MIDI.
 */
export function HitTraceMidiSection() {
  const snap = useHitTraceSnapshot();
  const [notice, setNotice] = useState<string>("");

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleCopy = useCallback(async () => {
    const nativeStats = await hitTrace.refreshNativeStats();
    const ok = await copyTextToClipboard(hitTrace.formatSummaryText(25, nativeStats));
    setNotice(ok ? translate("resumo_copiado") : translate("nao_foi_possivel_copiar_automaticamente"));
  }, []);

  const handleDownload = useCallback(async () => {
    const nativeStats = await hitTrace.refreshNativeStats();
    downloadJsonFile(hitTrace.exportJson(nativeStats));
    setNotice(translate("arquivo_json_baixado"));
  }, []);

  const hasEvents = snap.eventCount > 0;
  const blockedTotal =
    snap.counters.blockedMinVelocity +
    snap.counters.blockedCrosstalk +
    snap.counters.blockedDebounce +
    snap.counters.blockedUnmapped +
    snap.counters.blockedDisabledPiece;

  return (
    <section className="gset-card gset-trace-card" data-trace-controls="1">
      <div className="gset-card-head">
        <div>
          <h3 className="gset-card-title">{translate("gravador_de_trace_midi")}</h3>
          <p className="gset-card-sub">
            {translate("captura_entrada_bruta_filtros_e_julgamento_ultimos")} {snap.capacity} {translate("eventos_para_diagnosticar_duplas_trios_no_tablet")}
          </p>
        </div>
        <span
          className={`gset-trace-badge${snap.recording ? " is-live" : ""}`}
          role="status"
          aria-live="polite"
        >
          <span className="gset-trace-dot" aria-hidden="true" />
          {snap.recording ? translate("gravando", { v0: snap.eventCount }) : translate("eventos", { v0: snap.eventCount })}
        </span>
      </div>

      <label className="gset-toggle">
        <input
          type="checkbox"
          aria-label={translate("ativar_modo_trace_na_barra_de_jogo")}
          checked={snap.enabled}
          onChange={(event) => hitTrace.setEnabled(event.target.checked)}
        />
        <span>
          <strong>{translate("ativar_modo_trace_na_barra_de_jogo")}</strong>
          <small>{translate("exibe_os_botoes_de_gravar_parar_limpar_e_copiar_diretame")}</small>
        </span>
      </label>

      <label className="gset-toggle">
        <input
          type="checkbox"
          aria-label={translate("gravar_apenas_tocando")}
          checked={snap.recordOnlyWhilePlaying}
          onChange={(event) => hitTrace.setRecordOnlyWhilePlaying(event.target.checked)}
        />
        <span>
          <strong>{translate("gravar_apenas_tocando")}</strong>
          <small>
            {translate("ignora_batidas_fora_do_play_para_que_testes_antes_ou_dep")}
          </small>
        </span>
      </label>

      {hasEvents || snap.counters.cc4Count > 0 || snap.counters.otherMidiCount > 0 ? (
        <div className="gset-trace-stats">
          <span>{translate("inputs")} <strong>{snap.counters.totalInputs}</strong></span>
          <span>{translate("bloqueados")} <strong>{blockedTotal}</strong></span>
          <span>{translate("misses")} <strong>{snap.counters.notesMissed}</strong></span>
          {snap.counters.crosstalkBypassed > 0 ? (
            <span>{translate("protegidos_acorde")} <strong>{snap.counters.crosstalkBypassed}</strong></span>
          ) : null}
          {snap.counters.cc4Count > 0 ? (
            <span>{translate("cc4_pedal")} <strong>{snap.counters.cc4Count}</strong></span>
          ) : null}
        </div>
      ) : null}

      <div className="gset-trace-actions">
        <button
          type="button"
          className={`gset-btn${snap.recording ? " is-danger" : " is-accent"}`}
          aria-pressed={snap.recording}
          onClick={() => hitTrace.toggle()}
        >
          {snap.recording ? translate("parar_trace") : translate("iniciar_trace")}
        </button>
        <button
          type="button"
          className="gset-btn"
          disabled={!hasEvents}
          onClick={() => void handleCopy()}
        >
          {translate("copiar_resumo")}
        </button>
        <button
          type="button"
          className="gset-btn"
          disabled={!hasEvents}
          onClick={() => void handleDownload()}
        >
          {translate("baixar_json")}
        </button>
        <button
          type="button"
          className="gset-btn"
          disabled={!hasEvents}
          onClick={() => {
            hitTrace.clear();
            setNotice(translate("trace_limpo"));
          }}
        >
          {translate("limpar")}
        </button>
      </div>

      {notice ? (
        <p className="gset-trace-notice" role="status" aria-live="polite">
          {notice}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Discrete floating pill used only in full-screen sub-modes (Learn / WaitMode) where PlayTopBar is hidden.
 */
export function HitTraceFloatingPill({ hidden = false }: { hidden?: boolean }) {
  const snap = useHitTraceSnapshot();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (hidden || !snap.enabled) {
    return null;
  }

  const handleCopy = async () => {
    const nativeStats = await hitTrace.refreshNativeStats();
    const ok = await copyTextToClipboard(hitTrace.formatSummaryText(25, nativeStats));
    if (ok) setCopied(true);
  };

  const handleDownload = async () => {
    const nativeStats = await hitTrace.refreshNativeStats();
    downloadJsonFile(hitTrace.exportJson(nativeStats));
  };

  return (
    <div
      className={`hit-trace-pill${snap.recording ? " is-recording" : " is-paused"}`}
      role="region"
      aria-label={translate("controles_do_modo_trace_ativo")}
      data-trace-pill="1"
    >
      <span className="hit-trace-pill-status">
        <span className="hit-trace-pill-dot" aria-hidden="true" />
        <span>
          {snap.recording ? translate("trace") : translate("trace_pronto")} · <strong>{snap.eventCount}</strong>
        </span>
      </span>
      <button
        type="button"
        className={`hit-trace-pill-btn${snap.recording ? " is-stop" : " is-rec"}`}
        aria-label={snap.recording ? translate("parar_de_gravar_trace") : translate("comecar_a_gravar_trace")}
        title={snap.recording ? translate("parar_de_gravar_trace") : translate("comecar_a_gravar_trace")}
        onClick={() => hitTrace.toggle()}
      >
        {snap.recording ? translate("parar") : translate("gravar")}
      </button>
      <button
        type="button"
        className="hit-trace-pill-btn"
        disabled={snap.eventCount === 0}
        aria-label={translate("limpar_trace")}
        title={translate("limpar_trace")}
        onClick={() => hitTrace.clear()}
      >
        {translate("limpar")}
      </button>
      <button
        type="button"
        className="hit-trace-pill-btn"
        disabled={snap.eventCount === 0}
        aria-label={translate("copiar_resumo_do_trace")}
        title={translate("copiar_resumo_do_trace")}
        onClick={() => void handleCopy()}
      >
        {copied ? translate("copiado") : translate("copiar")}
      </button>
      <button
        type="button"
        className="hit-trace-pill-btn"
        disabled={snap.eventCount === 0}
        aria-label={translate("baixar_json_do_trace")}
        title={translate("baixar_json_do_trace")}
        onClick={() => void handleDownload()}
      >
        JSON
      </button>
      <button
        type="button"
        className="hit-trace-pill-btn is-close"
        aria-label={translate("desativar_modo_trace")}
        title={translate("desativar_modo_trace")}
        onClick={() => hitTrace.setEnabled(false)}
      >
        ×
      </button>
    </div>
  );
}
