import { useI18n } from "../i18n/I18nProvider";
import { LanguageFlagPicker } from "../i18n/LanguageFlagPicker";
import { LocaleChoiceGrid } from "../i18n/LocaleChoiceGrid";
import type { AppLocale } from "../i18n/locales";
import { translate } from "../i18n/runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import drumTrainerLogo from "../assets/drumtrainer-logo.webp";
import { computeVisualizerBarLevels, VISUALIZER_BAR_COUNT } from "../audio/startScreenTheme";
import type { MidiDevice } from "../input/InputHub";
import type { MidiStatus } from "../input/midiMap";
import type { PlayerProfile, ProgressStore } from "../learn/progress";
import { buildProfileCardSummary, resolveProfileExperienceMode, resolveProfileTheme } from "../profiles/profileSummary";
import { themeCssVariables } from "../theme/applyTheme";
import {
  defaultThemeForExperienceMode,
  getThemeById,
  type ExperienceMode,
  type ThemeId,
} from "../theme/themes";
import { MASCOT_CATALOG, RANDOM_MASCOT_ART, playMascotArt, playMascotName } from "./mascot/art";
import type { MascotChoice } from "./mascot/mood";
import { BuildStamp } from "./BuildStamp";
import { MascotPicker } from "./MascotPicker";
import {
  PROFILE_NAME_ARIA_LABEL,
  PROFILE_NAME_PLACEHOLDER,
  PROFILE_NAME_TITLE,
} from "./profileFormConstants";
import { ThemePickerButton } from "./ThemePickerButton";
import { MidiUnsupportedBanner } from "./MidiUnsupportedNotice";
import { midiStatusSummary } from "./settings/midiStatus";
import type { GlobalSettingsTabId } from "./settings/GlobalSettingsModal";
import "./settings/settingsModal.css";
import "./startScreen.css";

type Draft = {
  id: string | null;
  name: string;
  mascotId: MascotChoice;
  experienceMode: ExperienceMode;
  themeId: ThemeId;
  leftHanded: boolean;
  locale: AppLocale;
};

const EMPTY_DRAFT: Draft = {
  id: null,
  name: "",
  mascotId: "liz",
  experienceMode: "kids",
  themeId: "kids-sky",
  leftHanded: false,
  locale: "pt-BR",
};

const EXPERIENCE_MODE_CHOICES: readonly { id: ExperienceMode; label: string; hint: string }[] = [
  { id: "kids", get label() { return translate("infantil"); }, get hint() { return translate("partituras_adaptadas_adesivos_e_tolerancia_maior"); } },
  { id: "adult", get label() { return translate("adulto"); }, get hint() { return translate("partituras_completas_e_precisao_de_estudio"); } },
];

const VISUALIZER_INDICES = Array.from({ length: VISUALIZER_BAR_COUNT }, (_, idx) => idx);

export function ProfilePicker({
  players,
  activeId,
  store,
  midiDevices,
  midiSelectedId,
  midiStatus,
  onReconnectMidi,
  themePlaying,
  themeMutedByVolume,
  onToggleThemeMusic,
  onReadThemeFrequency,
  onOpenGlobalSettings,
  onChange,
  onDone,
  homeLocale,
  onHomeLocale,
}: {
  players: PlayerProfile[];
  activeId: string | null;
  store: ProgressStore;
  midiDevices: readonly MidiDevice[];
  midiSelectedId: string;
  midiStatus: MidiStatus;
  onReconnectMidi?: () => void;
  themePlaying: boolean;
  themeMutedByVolume: boolean;
  onToggleThemeMusic: () => void;
  onReadThemeFrequency: () => Uint8Array | null;
  onOpenGlobalSettings: (tab?: GlobalSettingsTabId) => void;
  onChange: () => void;
  onDone: () => void;
  homeLocale: AppLocale;
  onHomeLocale: (locale: AppLocale) => void;
}) {
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(
    players.length === 0 ? { ...EMPTY_DRAFT, locale: homeLocale } : null,
  );
  const [previewThemeId, setPreviewThemeId] = useState<ThemeId | null>(null);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [nowDate] = useState(() => new Date());

  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const themePlayingRef = useRef(themePlaying);
  const readFreqRef = useRef(onReadThemeFrequency);

  useEffect(() => {
    themePlayingRef.current = themePlaying;
  }, [themePlaying]);

  useEffect(() => {
    readFreqRef.current = onReadThemeFrequency;
  }, [onReadThemeFrequency]);

  const { locale: uiLocale } = useI18n();
  const midiInfo = useMemo(
    () => midiStatusSummary(midiStatus, midiDevices, midiSelectedId),
    [midiStatus, midiDevices, midiSelectedId, uiLocale],
  );

  // 60fps zero-allocation rAF loop driving reactive frequency bars (when playing) or slow organic idle wave (when paused)
  useEffect(() => {
    const prevLevels = new Float32Array(VISUALIZER_BAR_COUNT).fill(0.16);
    const outLevels = new Float32Array(VISUALIZER_BAR_COUNT).fill(0.16);
    let lastTs = performance.now();
    let rafId = 0;

    const frame = (ts: number) => {
      const dtSec = Math.max(0.001, (ts - lastTs) / 1000);
      lastTs = ts;
      const playing = themePlayingRef.current;
      const freq = playing ? readFreqRef.current() : null;

      computeVisualizerBarLevels({
        isPlaying: playing,
        frequencyData: freq,
        barCount: VISUALIZER_BAR_COUNT,
        prevLevels,
        outLevels,
        nowSec: ts / 1000,
        dtSec,
      });

      for (let i = 0; i < VISUALIZER_BAR_COUNT; i++) {
        const level = outLevels[i];
        prevLevels[i] = level;
        const el = barRefs.current[i];
        if (el) {
          el.style.transform = `scaleY(${level.toFixed(3)})`;
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    if (!draft) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape" && players.length > 0) {
        setDraft(null);
        setPreviewThemeId(null);
        setConfirmDelete(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [draft, players.length]);

  function openCreateModal() {
    setError("");
    setConfirmDelete(false);
    setPreviewThemeId(null);
    setDraft({ ...EMPTY_DRAFT, locale: homeLocale });
  }

  function openEditModal(player: PlayerProfile) {
    setError("");
    setConfirmDelete(false);
    setPreviewThemeId(null);
    setDraft({
      id: player.id,
      name: player.name,
      mascotId: player.mascotId,
      experienceMode: resolveProfileExperienceMode(player),
      themeId: resolveProfileTheme(player),
      leftHanded: player.prefs.leftHanded,
      locale: player.locale ?? homeLocale,
    });
  }

  function closeModal() {
    setDraft(null);
    setPreviewThemeId(null);
    setConfirmDelete(false);
  }

  function saveDraft() {
    if (!draft) return;
    const kind = draft.experienceMode === "kids" ? "kid" : "adult";
    const result = draft.id
      ? store.patchAppearance(draft.id, {
          name: draft.name,
          mascotId: draft.mascotId,
          experienceMode: draft.experienceMode,
          kind,
          themeId: draft.themeId,
          theme: draft.themeId,
          leftHanded: draft.leftHanded,
          locale: draft.locale,
        })
      : store.create(draft.name, {
          mascotId: draft.mascotId,
          experienceMode: draft.experienceMode,
          kind,
          themeId: draft.themeId,
          theme: draft.themeId,
          leftHanded: draft.leftHanded,
          locale: draft.locale,
        });
    if (!result.ok) {
      setError(result.error === "long-name" ? translate("o_nome_ficou_grande_demais") : translate("escreva_um_nome_para_o_perfil"));
      return;
    }
    setError("");
    setConfirmDelete(false);
    setPreviewThemeId(null);
    setDraft(null);
    onChange();
  }

  function deleteDraftProfile() {
    if (!draft?.id) return;
    store.delete(draft.id);
    setConfirmDelete(false);
    setPreviewThemeId(null);
    onChange();
    if (store.players().length === 0) {
      setEditMode(false);
      setDraft(EMPTY_DRAFT);
    } else {
      setDraft(null);
    }
  }

  const previewThumbs = MASCOT_CATALOG.slice(0, 4);
  const modalTheme = draft ? getThemeById(previewThemeId ?? draft.themeId) : null;
  const modalThemeStyle = useMemo(
    () => (modalTheme ? (themeCssVariables(modalTheme) as React.CSSProperties) : undefined),
    [modalTheme],
  );

  return (
    <div className={`start-screen${themePlaying ? " is-sound-playing" : ""}`} data-screen="profiles">
      {/* Studio atmospheric backdrop */}
      <div className="start-bg-layer" aria-hidden="true">
        <div className="start-bg-grid" />
        <span className="start-bg-watermark">DRUMTRAINER</span>
        <div className="start-bg-eq">
          {VISUALIZER_INDICES.map((idx) => (
            <span
              key={idx}
              ref={(el) => {
                barRefs.current[idx] = el;
              }}
              className="start-eq-bar"
            />
          ))}
        </div>
      </div>

      <MidiUnsupportedBanner />

      {/* Top Bar: USB-MIDI status + Global Settings gear + Edit Profiles */}
      <header className="start-header">
        <button
          type="button"
          className={`start-midi-pill${midiInfo.connected ? " is-connected" : ""}`}
          onClick={() => {
            if (midiStatus === "denied" || midiStatus === "error") {
              onReconnectMidi?.();
              return;
            }
            if (!midiInfo.connected && midiStatus !== "unsupported") {
              onReconnectMidi?.();
            }
            onOpenGlobalSettings("midi");
          }}
          title={
            midiStatus === "denied" || midiStatus === "error"
              ? translate("toque_para_tentar_conectar_midi_novamente")
              : translate("abrir_configuracoes_de_midi")
          }
          aria-label={
            midiStatus === "denied" || midiStatus === "error"
              ? translate("status_midi_toque_para_tentar_conectar_midi_novamente", { v0: midiInfo.label })
              : translate("status_midi_abrir_configuracoes_de_midi", { v0: midiInfo.deviceName, v1: midiInfo.label })
          }
        >
          <span className="start-midi-dot" aria-hidden="true" />
          <span className="start-midi-copy">
            <span className="start-midi-name">{midiInfo.deviceName}</span>
            <span className="start-midi-state">
              {midiStatus === "denied" || midiStatus === "error"
                ? translate("toque_para_reconectar", { v0: midiInfo.label })
                : midiInfo.label}
            </span>
          </span>
        </button>

        <div className="start-header-actions">
          <LanguageFlagPicker locale={homeLocale} onChange={onHomeLocale} />
          <button
            type="button"
            className="start-top-btn"
            aria-label={translate("configuracoes_globais")}
            title={translate("configuracoes_globais")}
            onClick={() => onOpenGlobalSettings("midi")}
          >
            <GearIcon />
            <span>{translate("configuracoes")}</span>
          </button>

          {players.length > 0 ? (
            <button
              type="button"
              className={`start-top-btn${editMode ? " is-active" : ""}`}
              aria-pressed={editMode}
              onClick={() => setEditMode((prev) => !prev)}
            >
              <PencilIcon />
              <span>{editMode ? translate("concluir_edicao") : translate("editar_perfis")}</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Main Content */}
      <main className="start-main">
        <div className="start-hero">
          <h1 className="start-brand">
            <img
              src={drumTrainerLogo}
              alt="DRUMTRAINER"
              className="start-brand-logo"
              width={1080}
              height={519}
              draggable={false}
            />
          </h1>
          <p className="start-question">{translate("quem_vai_tocar_hoje")}</p>
          {editMode ? (
            <p className="start-edit-banner" role="status">
              {translate("modo_de_edicao_ativo_toque_em_qualquer_perfil_para_edita")}
            </p>
          ) : null}
        </div>

        <section className="start-grid" aria-label={translate("perfis_de_bateristas")}>
          {players.map((player) => {
            const summary = buildProfileCardSummary(player, nowDate);
            const selected = player.id === activeId;
            return (
              <article
                key={player.id}
                role="button"
                tabIndex={0}
                className={`start-card${selected ? " is-selected" : ""}`}
                aria-label={editMode ? translate("editar_perfil_2", { v0: player.name }) : translate("entrar_no_perfil", { v0: player.name })}
                onClick={() => {
                  if (editMode) {
                    openEditModal(player);
                    return;
                  }
                  store.select(player.id);
                  onChange();
                  onDone();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (editMode) {
                      openEditModal(player);
                    } else {
                      store.select(player.id);
                      onChange();
                      onDone();
                    }
                  }
                }}
              >
                {editMode ? (
                  <button
                    type="button"
                    className="start-card-edit-btn"
                    aria-label={translate("editar_2", { v0: player.name })}
                    onClick={(event) => {
                      event.stopPropagation();
                      openEditModal(player);
                    }}
                  >
                    <PencilIcon />
                  </button>
                ) : null}

                <span className="start-theme-badge">{summary.themeBadge}</span>

                <div className="start-portrait">
                  {player.mascotId === "random" ? (
                    <div className="start-random-portrait" role="img" aria-label={translate("mascote_aleatorio")}>
                      <img src={RANDOM_MASCOT_ART} alt="" draggable={false} />
                      <span className="start-random-tag">{translate("aleatorio")}</span>
                    </div>
                  ) : (
                    <img
                      src={playMascotArt(player.mascotId, "normal")}
                      alt={playMascotName(player.mascotId)}
                      draggable={false}
                    />
                  )}
                </div>

                <div className="start-card-info">
                  <h2 className="start-card-name">{player.name}</h2>
                  <p className="start-card-sub">
                    <span>
                      {translate("nivel")} {summary.level} • {summary.levelSubtitle}
                    </span>
                    {player.prefs.leftHanded ? <span className="start-hand-pill">{translate("canhoto")}</span> : null}
                  </p>
                  <p className="start-card-streak">
                    {summary.streak > 0
                      ? `${summary.streak} ${summary.streak === 1 ? translate("dia_seguido") : translate("dias_seguidos")} 🔥`
                      : translate("pronto_para_comecar")}
                  </p>
                  <p className="start-card-stat">
                    {summary.experienceMode === "kids"
                      ? `★ ${summary.totalStars} ${summary.totalStars === 1 ? translate("estrela") : translate("estrelas_3")}`
                      : summary.averageAccuracy != null
                        ? translate("media_2", { v0: summary.averageAccuracy, v1: summary.bestBpm ? ` • ${summary.bestBpm} BPM` : "" })
                        : `★ ${summary.totalStars} ${summary.totalStars === 1 ? translate("estrela") : translate("estrelas_3")}`}
                  </p>
                </div>
              </article>
            );
          })}

          <article
            role="button"
            tabIndex={0}
            className="start-card is-new"
            aria-label={translate("criar_novo_perfil")}
            onClick={openCreateModal}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openCreateModal();
              }
            }}
          >
            <span className="start-theme-badge">{translate("novo_perfil")}</span>

            <div className="start-plus-ring" aria-hidden="true">
              <div className="start-plus-circle">+</div>
            </div>

            <div className="start-card-info">
              <h2 className="start-card-name">{translate("criar_novo_perfil")}</h2>
              <p className="start-card-sub">{translate("adicionar_novo_baterista")}</p>
              <div className="start-mini-strip" aria-hidden="true">
                {previewThumbs.map((item) => (
                  <img key={item.id} src={item.previewArt} alt="" draggable={false} />
                ))}
              </div>
            </div>
          </article>
        </section>
      </main>

      {/* Footer: hint + Play/Pause Background Music */}
      <footer className="start-footer">
        <p className="start-footer-hint">
          {themeMutedByVolume
            ? translate("volume_master_ou_musica_em_0_ajuste_nas_configuracoes_gl")
            : translate("toque_em_um_perfil_para_iniciar_midi_mixer_e_backup_fica")}
        </p>
        <BuildStamp />

        <button
          type="button"
          data-theme-toggle="1"
          className={`start-sound-btn is-icon-only${themePlaying ? " is-playing" : ""}`}
          aria-pressed={themePlaying}
          aria-label={themePlaying ? translate("pausar_musica_de_fundo") : translate("tocar_musica_de_fundo")}
          title={themePlaying ? translate("pausar_musica_de_fundo") : translate("tocar_musica_de_fundo")}
          onClick={onToggleThemeMusic}
        >
          {themePlaying ? <PauseIcon /> : <PlayIcon />}
        </button>
      </footer>

      {/* Create / Edit Profile Modal (live theme preview stays scoped to modal, Start Screen backdrop stays dark) */}
      {draft && modalTheme ? (
        <div
          className="gset-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && players.length > 0) {
              closeModal();
            }
          }}
        >
          <form
            className="gset-dialog is-profile-themed"
            data-theme={modalTheme.id}
            data-color-scheme={modalTheme.colorScheme}
            data-experience-mode={draft.experienceMode}
            style={modalThemeStyle}
            onSubmit={(event) => {
              event.preventDefault();
              saveDraft();
            }}
          >
            <header className="gset-header">
              <div>
                <h2 id="profile-modal-title" className="gset-title">
                  {draft.id ? translate("editar_perfil") : translate("criar_novo_perfil")}
                </h2>
                <p className="gset-subtitle">{translate("escolha_nome_mascote_e_tema_de_visualizacao")}</p>
              </div>
              {players.length > 0 ? (
                <button
                  type="button"
                  className="gset-close"
                  aria-label={translate("fechar")}
                  onClick={closeModal}
                >
                  ✕
                </button>
              ) : null}
            </header>

            <div className="gset-body">
              <div className="gset-panel">
                {/* Live mini-preview reflecting the hovered/selected theme without altering Start Screen backdrop */}
                <div className="start-profile-mini-preview" data-testid="profile-modal-preview">
                  <div className="start-profile-mini-avatar" aria-hidden="true">
                    {draft.mascotId === "random" ? (
                      <img src={RANDOM_MASCOT_ART} alt="" draggable={false} />
                    ) : (
                      <img src={playMascotArt(draft.mascotId, "normal")} alt="" draggable={false} />
                    )}
                  </div>
                  <div className="start-profile-mini-copy">
                    <strong>{draft.name.trim() || translate("novo_baterista")}</strong>
                    <span className="start-profile-mini-badge">
                      {draft.experienceMode === "kids" ? translate("infantil") : translate("adulto")} · {modalTheme.label}
                    </span>
                  </div>
                </div>

                <label className="gset-field">
                  <span className="gset-field-label">{translate("nome_do_baterista")}</span>
                  <input
                    type="text"
                    className="gset-input"
                    aria-label={PROFILE_NAME_ARIA_LABEL()}
                    title={PROFILE_NAME_TITLE()}
                    maxLength={24}
                    placeholder={PROFILE_NAME_PLACEHOLDER()}
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    autoFocus
                  />
                </label>

                <div className="gset-field">
                  <span className="gset-field-label">{translate("mascote_do_perfil")}</span>
                  <MascotPicker
                    value={draft.mascotId}
                    onChange={(mascotId) => setDraft({ ...draft, mascotId })}
                  />
                </div>

                <div className="gset-field">
                  <span className="gset-field-label">{translate("modo_de_jogo")}</span>
                  <div className="start-mode-grid" role="group" aria-label={translate("escolher_modo_de_jogo")}>
                    {EXPERIENCE_MODE_CHOICES.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`start-theme-opt${draft.experienceMode === opt.id ? " is-selected" : ""}`}
                        aria-pressed={draft.experienceMode === opt.id}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            experienceMode: opt.id,
                            themeId: draft.id ? draft.themeId : defaultThemeForExperienceMode(opt.id),
                          })
                        }
                      >
                        <strong>{opt.label}</strong>
                        <small>{opt.hint}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="gset-field">
                  <span className="gset-field-label">{translate("tema_visual")}</span>
                  <ThemePickerButton
                    value={draft.themeId}
                    previewScope="local"
                    onPreviewChange={setPreviewThemeId}
                    placement="up"
                    fullWidth
                    ariaLabel={translate("tema_visual_do_perfil")}
                    onChange={(themeId) => {
                      setPreviewThemeId(null);
                      setDraft({ ...draft, themeId });
                    }}
                  />
                </div>

                <div className="gset-field">
                  <span className="gset-field-label" id="profile-language-label">{translate("profile_language")}</span>
                  <LocaleChoiceGrid
                    value={draft.locale}
                    labelledBy="profile-language-label"
                    onChange={(locale) => setDraft({ ...draft, locale })}
                  />
                </div>

                <div className="gset-field">
                  <span className="gset-field-label">{translate("mao_dominante_notacao_r_l")}</span>
                  <div className="start-hand-row" role="group" aria-label={translate("mao_dominante")}>
                    <button
                      type="button"
                      className={`gset-tab${!draft.leftHanded ? " is-active" : ""}`}
                      aria-pressed={!draft.leftHanded}
                      onClick={() => setDraft({ ...draft, leftHanded: false })}
                    >
                      {translate("destro_r_l")}
                    </button>
                    <button
                      type="button"
                      className={`gset-tab${draft.leftHanded ? " is-active" : ""}`}
                      aria-pressed={draft.leftHanded}
                      onClick={() => setDraft({ ...draft, leftHanded: true })}
                    >
                      {translate("canhoto_l_r")}
                    </button>
                  </div>
                </div>

                {error ? (
                  <p className="gset-feedback is-error" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
            </div>

            <footer className="gset-footer start-modal-footer">
              {draft.id ? (
                confirmDelete ? (
                  <div className="gset-confirm-row">
                    <button type="button" className="gset-btn is-danger" onClick={deleteDraftProfile}>
                      {translate("confirmar_exclusao")}
                    </button>
                    <button type="button" className="gset-btn" onClick={() => setConfirmDelete(false)}>
                      {translate("manter_perfil")}
                    </button>
                  </div>
                ) : (
                  <button type="button" className="gset-btn is-danger" onClick={() => setConfirmDelete(true)}>
                    {translate("excluir_perfil")}
                  </button>
                )
              ) : null}

              <div className="start-modal-footer-right">
                {players.length > 0 ? (
                  <button
                    type="button"
                    className="gset-btn"
                    onClick={closeModal}
                  >
                    {translate("cancelar")}
                  </button>
                ) : null}
                <button type="submit" className="gset-btn is-accent">
                  {translate("salvar_perfil")}
                </button>
              </div>
            </footer>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function GearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v14l11-7-11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
      <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
    </svg>
  );
}
