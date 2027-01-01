import { translate } from "../../i18n/runtime";
import { useState } from "react";
import {
  AUDIO_LATENCY_MAX_MS,
  AUDIO_LATENCY_MIN_MS,
  AUDIO_OUTPUT_PROFILES,
  AUDIO_OUTPUT_PROFILE_META,
  formatOutputProfileBadge,
  type AudioOutputProfileId,
} from "../../audio/outputLatency";
import { defaultMixerVolumesPatch, type GlobalAudioSettings } from "../../prefs/globalSettings";
import { OffsetMsControl } from "../OffsetMsControl";
import { LatencyCalibrator, type CalibrationHost } from "./LatencyCalibrator";

export function GlobalAudioTab({
  settings,
  onChange,
  onTestMetronome,
  onTestSound,
  calibrationHost,
}: {
  settings: GlobalAudioSettings;
  onChange: (patch: Partial<GlobalAudioSettings>) => void;
  onTestMetronome: () => void;
  onTestSound?: () => void;
  calibrationHost?: CalibrationHost;
}) {
  const [calibrating, setCalibrating] = useState(false);
  const [browserRefresh, setBrowserRefresh] = useState(0);

  const pct = (value: number) => `${Math.round(value * 100)}%`;
  const activeProfile: AudioOutputProfileId = settings.outputProfile;
  const activeMeta = AUDIO_OUTPUT_PROFILE_META[activeProfile];
  const activeLatency = settings.latencyMs;

  void browserRefresh;
  const browserLatency = calibrationHost?.getBrowserLatencyInfo() ?? null;

  const setProfile = (profile: AudioOutputProfileId) => {
    setCalibrating(false);
    onChange({ outputProfile: profile });
  };

  const setActiveLatency = (nextMs: number) => {
    const clamped = Math.round(Math.min(AUDIO_LATENCY_MAX_MS, Math.max(AUDIO_LATENCY_MIN_MS, nextMs)));
    onChange({ latencyMs: clamped });
  };

  return (
    <div className="gset-panel" data-tab="audio">
      <section className="gset-card">
        <div className="gset-card-head">
          <div>
            <h3 className="gset-card-title">{translate("saida_de_audio_e_latencia")}</h3>
            <p className="gset-card-sub">
              {translate("configuracao_global_salva_neste_aparelho_o_deslocamento_")}
            </p>
          </div>
          <span className={`gset-output-pill is-${activeProfile}`} data-output-profile={activeProfile}>
            {formatOutputProfileBadge(activeProfile, activeLatency)}
          </span>
        </div>

        <div className="gset-output-profiles" role="radiogroup" aria-label={translate("perfil_de_saida_de_audio")}>
          {AUDIO_OUTPUT_PROFILES.map((profileId) => {
            const meta = AUDIO_OUTPUT_PROFILE_META[profileId];
            const selected = activeProfile === profileId;
            const storedMs = settings.outputLatencyByProfile[profileId];
            return (
              <button
                key={profileId}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`gset-profile-card${selected ? " is-active" : ""}`}
                onClick={() => setProfile(profileId)}
              >
                <span className="gset-profile-card-top">
                  <strong>{meta.label}</strong>
                  <span className="gset-profile-ms">
                    {profileId === "bluetooth" ? translate("ms_10", { storedMs }) : translate("ms_7", { storedMs })}
                  </span>
                </span>
                <small>{meta.description}</small>
              </button>
            );
          })}
        </div>

        <OffsetMsControl
          label={translate("compensacao", { v0: activeMeta.label })}
          ariaLabel={translate("compensacao_de_latencia_da_saida_em_milissegundos")}
          value={activeLatency}
          min={AUDIO_LATENCY_MIN_MS}
          max={AUDIO_LATENCY_MAX_MS}
          resetValue={activeMeta.defaultLatencyMs}
          resetLabel={activeMeta.defaultLatencyMs === 0 ? translate("zerar") : translate("padrao", { v0: activeMeta.defaultLatencyMs })}
          onChange={setActiveLatency}
          headerAction={
            <>
              {calibrationHost ? (
                <button
                  type="button"
                  className={`gset-btn${calibrating ? "" : " is-accent"}`}
                  aria-expanded={calibrating}
                  onClick={() => setCalibrating((prev) => !prev)}
                >
                  {calibrating ? translate("fechar_calibrador") : translate("calibrar")}
                </button>
              ) : null}
              <button
                type="button"
                className="gset-btn"
                onClick={() => {
                  onTestMetronome();
                  setBrowserRefresh((n) => n + 1);
                }}
              >
                {translate("testar_metronomo")}
              </button>
            </>
          }
        />

        {calibrating && calibrationHost ? (
          <LatencyCalibrator
            profile={activeProfile}
            currentLatencyMs={activeLatency}
            host={calibrationHost}
            onApply={(suggestedMs) => setActiveLatency(suggestedMs)}
            onClose={() => setCalibrating(false)}
          />
        ) : null}

        <p className="gset-browser-latency" role="note">
          <strong>{translate("referencia_do_navegador")}</strong>{" "}
          {browserLatency?.supported && browserLatency.totalMs != null
            ? translate("ms_saida_ms_base_ms", { v0: browserLatency.totalMs, v1: browserLatency.outputMs ?? 0, v2: browserLatency.baseMs ?? 0 })
            : translate("indisponivel_ou_audio_ainda_nao_iniciado")}
          {" "}
          {translate("usamos_sempre_o_valor_do_perfil_acima_como_compensacao_p")}
        </p>

        <div className="gset-divider" />

        <label className="gset-toggle">
          <input
            type="checkbox"
            checked={settings.muteInternalPads}
            onChange={(event) => onChange({ muteInternalPads: event.target.checked })}
          />
          <span>
            <strong>{translate("desligar_retorno_sonoro_dos_pads_no_app_usar_som_do_modu")}</strong>
            <small>
              {translate("ativado_por_padrao_no_modo_bluetooth_para_evitar_atraso_")}
            </small>
          </span>
        </label>

        <label className="gset-toggle">
          <input
            type="checkbox"
            checked={settings.sessionSyncOnFirstPlay}
            onChange={(event) => onChange({ sessionSyncOnFirstPlay: event.target.checked })}
          />
          <span>
            <strong>{translate("pedir_sincronia_na_1a_musica_da_sessao")}</strong>
            <small>
              {translate("executa_a_contagem_rapida_1_2_3_4_ao_dar_play_pela_prime")}
            </small>
          </span>
        </label>
      </section>

      <section className="gset-card">
        <div className="gset-card-head">
          <div>
            <h3 className="gset-card-title">{translate("mixer_global")}</h3>
            <p className="gset-card-sub">{translate("volumes_independentes_compartilhados_por_todos_os_perfis")}</p>
          </div>
          <div className="gset-inline-actions">
            {onTestSound ? (
              <button type="button" className="gset-btn" onClick={onTestSound}>
                {translate("testar_som")}
              </button>
            ) : null}
            <button
              type="button"
              className="gset-btn"
              onClick={() => onChange(defaultMixerVolumesPatch())}
            >
              {translate("restaurar_volumes")}
            </button>
          </div>
        </div>

        <div className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("volume_mestre")}</span>
            <div className="gset-inline-actions">
              <strong>{settings.masterMuted ? translate("mudo") : pct(settings.masterVolume)}</strong>
              <button
                type="button"
                className={`gset-btn${settings.masterMuted ? " is-danger" : ""}`}
                aria-pressed={settings.masterMuted}
                onClick={() => onChange({ masterMuted: !settings.masterMuted })}
              >
                {settings.masterMuted ? translate("desmutar") : translate("silenciar")}
              </button>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            aria-label={translate("volume_master")}
            value={settings.masterMuted ? 0 : Math.round(settings.masterVolume * 100)}
            onChange={(event) => {
              const nextVol = Number(event.target.value) / 100;
              onChange({
                masterVolume: nextVol,
                ...(nextVol > 0 && settings.masterMuted ? { masterMuted: false } : {}),
              });
            }}
          />
        </div>

        <label className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("musica_de_fundo")}</span>
            <strong>{pct(settings.backingVolume)}</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            aria-label={translate("volume_da_musica_de_fundo")}
            value={Math.round(settings.backingVolume * 100)}
            onChange={(event) => onChange({ backingVolume: Number(event.target.value) / 100 })}
          />
        </label>

        <label className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("metronomo")}</span>
            <strong>{pct(settings.metronomeVolume)}</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            aria-label={translate("volume_do_metronomo")}
            value={Math.round(settings.metronomeVolume * 100)}
            onChange={(event) => onChange({ metronomeVolume: Number(event.target.value) / 100 })}
          />
        </label>

        <label className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("som_interno_dos_pads")}</span>
            <strong>{settings.muteInternalPads ? translate("silenciado") : pct(settings.padVolume)}</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            disabled={settings.muteInternalPads}
            aria-label={translate("volume_do_som_interno_dos_pads")}
            value={Math.round(settings.padVolume * 100)}
            onChange={(event) => onChange({ padVolume: Number(event.target.value) / 100 })}
          />
        </label>
      </section>

      <section className="gset-card">
        <div className="gset-card-head">
          <div>
            <h3 className="gset-card-title">{translate("som_da_bateria")}</h3>
            <p className="gset-card-sub">
              {translate("samples_acusticos_com_fallback_automatico_para_o_sinteti")}
            </p>
          </div>
        </div>

        <div className="gset-segmented" role="radiogroup" aria-label={translate("tipo_de_som_da_bateria")}>
          <button
            type="button"
            role="radio"
            aria-checked={settings.drumKitMode === "acoustic"}
            className={`gset-seg-btn${settings.drumKitMode === "acoustic" ? " is-active" : ""}`}
            title={translate("usar_samples_acusticos_com_fallback_automatico_para_o_si")}
            onClick={() => onChange({ drumKitMode: "acoustic" })}
          >
            {translate("kit_acustico")}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={settings.drumKitMode === "synth"}
            className={`gset-seg-btn${settings.drumKitMode === "synth" ? " is-active" : ""}`}
            title={translate("usar_apenas_o_sintetizador_web_audio")}
            onClick={() => onChange({ drumKitMode: "synth" })}
          >
            {translate("sintetizado")}
          </button>
        </div>

        <label className="gset-slider-block">
          <div className="gset-slider-top">
            <span>{translate("ambiencia_sala")}</span>
            <strong>{pct(settings.roomAmbience)}</strong>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            aria-label={translate("ambiencia_sala")}
            title={translate("ambiencia_sala")}
            value={Math.round(settings.roomAmbience * 100)}
            onChange={(event) => onChange({ roomAmbience: Number(event.target.value) / 100 })}
          />
        </label>
      </section>
    </div>
  );
}
