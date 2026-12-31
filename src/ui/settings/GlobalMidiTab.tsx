import { translate } from "../../i18n/runtime";
import type { MidiDevice, MidiMonitorEvent } from "../../input/InputHub";
import type { MidiStatus } from "../../input/midiMap";
import {
  DEFAULT_KICK_MIN_VELOCITY,
  type GlobalMidiSettings,
} from "../../prefs/globalSettings";
import { detectMidiSupport } from "../../input/midiSupport";
import { HitTraceMidiSection } from "../HitTraceControls";
import { MidiUnsupportedNotice } from "../MidiUnsupportedNotice";
import { midiStatusSummary } from "./midiStatus";

export function GlobalMidiTab({
  settings,
  devices,
  selectedDeviceId,
  midiStatus,
  midiError = null,
  midiMonitor,
  lastMidiEvent,
  showPadMappingAction = true,
  onSelectDevice,
  onRefreshDevices,
  onReconnectMidi,
  onOpenPadMapping,
  onChange,
}: {
  settings: GlobalMidiSettings;
  devices: readonly MidiDevice[];
  selectedDeviceId: string;
  midiStatus: MidiStatus;
  midiError?: string | null;
  midiMonitor: string;
  lastMidiEvent: MidiMonitorEvent | null;
  showPadMappingAction?: boolean;
  onSelectDevice: (id: string) => void;
  onRefreshDevices: () => void;
  onReconnectMidi?: () => void;
  onOpenPadMapping?: () => void;
  onChange: (patch: Partial<GlobalMidiSettings>) => void;
}) {
  const summary = midiStatusSummary(midiStatus, devices, selectedDeviceId);
  const midiSupport = detectMidiSupport();
  const effectiveSelectedId =
    midiStatus === "connected" && devices.some((d) => d.id === selectedDeviceId)
      ? selectedDeviceId
      : "";
  const kickMinVelocity = settings.minVelocityByPiece?.kick ?? DEFAULT_KICK_MIN_VELOCITY;
  const velPct = lastMidiEvent ? Math.round((lastMidiEvent.velocity / 127) * 100) : 0;
  const handleReconnect = onReconnectMidi ?? onRefreshDevices;

  return (
    <div className="gset-panel" data-tab="midi">
      {midiSupport.status !== "supported" ? <MidiUnsupportedNotice variant="card" support={midiSupport} /> : null}
      <section className="gset-card">
        <div className="gset-card-head">
          <div>
            <h3 className="gset-card-title">{translate("dispositivo_de_entrada_web_midi")}</h3>
            <p className="gset-card-sub">
              {translate("status_atual")} <strong className={summary.connected ? "is-ok" : "is-warn"}>{summary.label}</strong>
            </p>
          </div>
          <div className="gset-card-actions" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className={`gset-btn${midiStatus === "denied" || midiStatus === "error" ? " is-accent" : ""}`}
              onClick={handleReconnect}
              aria-label={translate("tentar_conectar_midi_novamente")}
            >
              {translate("tentar_conectar_midi_novamente")}
            </button>
            <button
              type="button"
              className="gset-btn"
              onClick={onRefreshDevices}
              aria-label={translate("atualizar_lista_de_dispositivos_midi")}
            >
              {translate("atualizar")}
            </button>
          </div>
        </div>

        {midiStatus === "error" && midiError ? (
          <p className="gset-midi-note is-ignored" role="alert" data-midi-error="1">
            {translate("erro_reportado_pelo_navegador")} <code>{midiError}</code>
          </p>
        ) : midiStatus === "denied" ? (
          <p className="gset-midi-note is-ignored" role="status">
            {translate("o_navegador_recusou_o_acesso_midi_verifique_se_midi_esta")}{" "}
            <strong>{translate("tentar_conectar_midi_novamente")}</strong>.
          </p>
        ) : null}

        <label className="gset-field">
          <span className="gset-field-label">{translate("bateria_modulo_conectado")}</span>
          <select
            className="gset-select"
            aria-label={translate("dispositivo_de_entrada_web_midi")}
            value={effectiveSelectedId}
            onChange={(event) => onSelectDevice(event.target.value)}
          >
            <option value="">{translate("modo_teclado_sem_dispositivo")}</option>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="gset-card">
        <h3 className="gset-card-title">{translate("monitor_midi_ao_vivo")}</h3>
        <p className="gset-card-sub">{translate("bata_em_qualquer_pad_para_verificar_nota_bruta_peca_mape")}</p>
        <div className="gset-midi-monitor" role="status" aria-live="polite">
          {lastMidiEvent ? (
            <>
              <div className="gset-midi-metrics">
                <div className="gset-midi-pill">
                  <span>{translate("nota_midi")}</span>
                  <strong>{lastMidiEvent.rawNote}</strong>
                </div>
                <div className="gset-midi-pill">
                  <span>{translate("voz_mapeada")}</span>
                  <strong>{lastMidiEvent.pieceLabel}</strong>
                </div>
                <div className="gset-midi-pill">
                  <span>{translate("velocity")}</span>
                  <strong>{lastMidiEvent.velocity}</strong>
                </div>
              </div>
              <div className="gset-vel-bar" aria-hidden="true">
                <span style={{ width: `${velPct}%` }} />
              </div>
              {lastMidiEvent.ignoredReason ? (
                <p className="gset-midi-note is-ignored">{translate("ignorado")} {lastMidiEvent.ignoredReason}</p>
              ) : null}
            </>
          ) : (
            <p className="gset-midi-empty">{midiMonitor || translate("aguardando_batida_midi")}</p>
          )}
        </div>
      </section>

      {showPadMappingAction && onOpenPadMapping ? (
        <section className="gset-card gset-card-row">
          <div>
            <h3 className="gset-card-title">{translate("mapeamento_de_pads_e_cores")}</h3>
            <p className="gset-card-sub">{translate("personalize_notas_midi_de_cada_peca_e_atalhos_de_teclado")}</p>
          </div>
          <button type="button" className="gset-btn is-accent" onClick={onOpenPadMapping}>
            {translate("mapear_pads")}
          </button>
        </section>
      ) : (
        <p className="gset-inline-note">
          {translate("o_mapeamento_de_pads_e_cores_fica_no_atalho_dedicado")} <strong>{translate("dispositivo")}</strong> {translate("do_menu_principal")}
        </p>
      )}

      <section className="gset-card">
        <h3 className="gset-card-title">{translate("filtros_anti_rebote_e_crosstalk")}</h3>

        <label className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("anti_rebote_debounce")}</span>
            <strong>{settings.debounceMs} ms</strong>
          </div>
          <input
            type="range"
            min={0}
            max={120}
            step={1}
            aria-label={translate("anti_rebote_debounce_em_ms")}
            value={settings.debounceMs}
            onChange={(event) => onChange({ debounceMs: Number(event.target.value) })}
          />
          <small className="gset-hint">{translate("evita_disparos_duplos_no_mesmo_pad_padrao_25_ms")}</small>
        </label>

        <label className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("velocity_minima_ghost")}</span>
            <strong>{settings.ghostMinVelocity}</strong>
          </div>
          <input
            type="range"
            min={1}
            max={40}
            step={1}
            aria-label={translate("velocity_minima_ghost_midi")}
            value={settings.ghostMinVelocity}
            onChange={(event) => onChange({ ghostMinVelocity: Number(event.target.value) })}
          />
          <small className="gset-hint">{translate("velocity_minima_ghost_hint")}</small>
        </label>

        <label className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("velocity_minima")}</span>
            <strong>{settings.minVelocity}</strong>
          </div>
          <input
            type="range"
            min={1}
            max={40}
            step={1}
            aria-label={translate("velocity_minima_midi")}
            value={settings.minVelocity}
            onChange={(event) => onChange({ minVelocity: Number(event.target.value) })}
          />
          <small className="gset-hint">{translate("ignora_vibracoes_muito_fracas_abaixo_desse_limiar_padrao")}</small>
        </label>

        <div className="gset-kick-sensitivity" data-kick-min-velocity="1">
          <div className="gset-card-head">
            <div>
              <h4 className="gset-sub-title">{translate("ajuste_de_sensibilidade_do_bumbo")}</h4>
              <p className="gset-card-sub">
                {translate("filtra_pre_disparos_mecanicos_do_pedal_sem_afetar_ghost_")}
              </p>
            </div>
            <button
              type="button"
              className="gset-btn"
              disabled={kickMinVelocity === DEFAULT_KICK_MIN_VELOCITY}
              aria-label={translate("restaurar_velocidade_minima_padrao_do_bumbo")}
              onClick={() =>
                onChange({
                  minVelocityByPiece: {
                    ...settings.minVelocityByPiece,
                    kick: DEFAULT_KICK_MIN_VELOCITY,
                  },
                })
              }
            >
              {translate("restaurar_padrao_2")}{DEFAULT_KICK_MIN_VELOCITY})
            </button>
          </div>
          <label className="gset-slider-block">
            <div className="gset-slider-top">
              <span>{translate("velocity_minima_do_bumbo")}</span>
              <strong>{kickMinVelocity}</strong>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={1}
              aria-label={translate("velocity_minima_do_bumbo")}
              value={kickMinVelocity}
              onChange={(event) =>
                onChange({
                  minVelocityByPiece: {
                    ...settings.minVelocityByPiece,
                    kick: Number(event.target.value),
                  },
                })
              }
            />
            <small className="gset-hint">
              {translate("limiar_dedicado_apenas_ao_bumbo_padrao")} {DEFAULT_KICK_MIN_VELOCITY}).
            </small>
          </label>
        </div>

        <label className="gset-toggle">
          <input
            type="checkbox"
            aria-label={translate("filtro_anti_crosstalk")}
            checked={settings.crosstalkFilter}
            onChange={(event) => onChange({ crosstalkFilter: event.target.checked })}
          />
          <span>
            <strong>{translate("filtro_anti_crosstalk")}</strong>
            <small>
              {translate("suprime_vibracoes_fracas_entre_pads_vizinhos_e_chick_aci")}
            </small>
          </span>
        </label>
      </section>

      <HitTraceMidiSection />
    </div>
  );
}
