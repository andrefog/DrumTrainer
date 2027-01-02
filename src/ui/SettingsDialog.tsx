import { LocaleChoiceGrid } from "../i18n/LocaleChoiceGrid";
import type { AppLocale } from "../i18n/locales";
import { translate } from "../i18n/runtime";
import { useEffect, useState } from "react";
import { START_MODES, type StartMode } from "../audio/leadIn";
import { bindingLabel, type BindingBook } from "../input/bindings";
import type { MidiDevice, MidiMonitorEvent } from "../input/InputHub";
import type { MidiStatus } from "../input/midiMap";
import type { MidiTransportId, MidiTransportStats, NativeMidiMode } from "../input/midiTransport";
import type { JudgeDifficultyId } from "../judge/difficulty";
import { GHOST_NOTES_PREFS, type GhostNotesPref } from "../judge/ghostPolicy";
import {
  TIMING_TOLERANCE_META,
  TIMING_TOLERANCE_ORDER,
  defaultTimingToleranceForExperienceMode,
  type TimingToleranceId,
} from "../judge/hitWindows";
import { PIECE_ORDER, PIECES } from "../pieces/mapping";
import type {
  GlobalAudioSettings,
  GlobalMidiSettings,
  GlobalSettings,
  GlobalSystemSettings,
} from "../prefs/globalSettings";
import type { LaneLayoutMode } from "../prefs/uiPrefs";
import {
  CANVAS_PERFORMANCE_I18N_KEYS,
  CANVAS_PERFORMANCE_MODES,
  type CanvasPerformanceMode,
} from "../render/canvasPerformance";
import type { RegionChoice, RegionId } from "../region/region";
import { REGION_LABEL } from "../region/region";
import type { FestivityChoice, FestivityId } from "../seasonal/registry";
import { FESTIVITIES_ENABLED, SEASONAL_THEMES } from "../seasonal/registry";
import {
  getThemeById,
  themeHasAnimations,
  type ExperienceMode,
  type ThemeId,
} from "../theme/themes";
import { COUNT_IN_LABEL, COUNT_IN_STYLES, type CountInStyle } from "../train/countIn";
import type { PieceId } from "../types/score";
import { BuildStamp } from "./BuildStamp";
import { DifficultyPicker } from "./DifficultyPicker";
import type { MascotChoice } from "./mascot/mood";
import { MascotPicker } from "./MascotPicker";
import { Modal } from "./Modal";
import {
  PROFILE_NAME_ARIA_LABEL,
  PROFILE_NAME_PLACEHOLDER,
  PROFILE_NAME_TITLE,
} from "./profileFormConstants";
import { ThemePickerButton } from "./ThemePickerButton";
import { GlobalAudioTab } from "./settings/GlobalAudioTab";
import { GlobalMidiTab } from "./settings/GlobalMidiTab";
import { GlobalSystemTab } from "./settings/GlobalSystemTab";
import type { CalibrationHost } from "./settings/LatencyCalibrator";
import "./settings/settingsModal.css";

export type SettingsTabId = "gameplay" | "visual" | "device" | "profile";
type DeviceSubTab = "keyboard" | "midi" | "audio" | "system";

const EXPERIENCE_MODE_OPTIONS: readonly { id: ExperienceMode; label: string }[] = [
  { id: "kids", get label() { return translate("infantil"); } },
  { id: "adult", get label() { return translate("adulto"); } },
];

const SHEET_BG_SWATCHES: readonly { hex: string; label: string }[] = [
  { hex: "#ffffff", get label() { return translate("branco"); } },
  { hex: "#fef9ef", get label() { return translate("creme"); } },
  { hex: "#f1f5f9", get label() { return translate("cinza_claro"); } },
  { hex: "#1e293b", get label() { return translate("ardosia_escuro"); } },
  { hex: "#0f172a", get label() { return translate("noturno"); } },
];

export function SettingsDialog({
  initialTab = "gameplay",
  initialDeviceSubTab = "audio",
  profileName,
  mascotId,
  experienceMode,
  theme,
  startMode,
  zoom,
  laneLayout,
  colored,
  pro,
  countIn,
  countInAnimation,
  showSideMascot = true,
  noteParticles = true,
  themeAnimations = true,
  streakGlow = true,
  performanceMode = "auto",
  sheetBgColor = null,
  regionChoice,
  regionLabel,
  regionAutomatic,
  festivity,
  visualEffects: _visualEffects,
  judgeDifficulty,
  ghostNotes = "auto",
  timingTolerance,
  useUniversalStickingNotation,
  leftHanded,
  profileLocale,
  autoStickingDefault,
  showGrooveCard,
  bandFollowDrummer = false,
  bindingBook,
  globalSettings,
  midiDevices,
  midiSelectedId,
  midiStatus,
  midiTransport = "web-midi",
  midiError = null,
  midiMonitor,
  lastMidiEvent,
  isNativeMidi = false,
  nativeMidiMode = null,
  profileCount,
  onProfileName,
  onMascot,
  onExperienceMode,
  onTheme,
  onStartMode,
  onZoom,
  onLaneLayout,
  onColored,
  onPro,
  onCountIn,
  onCountInAnimation,
  onShowSideMascot,
  onNoteParticles,
  onThemeAnimations,
  onStreakGlow,
  onPerformanceMode,
  onSheetBgColor,
  onRegion,
  onFestivity,
  onVisualEffects: _onVisualEffects,
  onJudgeDifficulty,
  onGhostNotes,
  onTimingTolerance,
  onUniversalStickingNotation,
  onLeftHanded,
  onProfileLocale,
  onAutoStickingDefault,
  onShowGrooveCard,
  onBandFollowDrummer,
  onBindKeyboardKey,
  onResetBindings,
  onOpenPadMapping,
  onSelectMidiDevice,
  onRefreshMidiDevices,
  onReconnectMidi,
  onSetNativeMidiMode,
  onReadNativeMidiStats,
  onPatchGlobalMidi,
  onPatchGlobalAudio,
  onPatchGlobalSystem,
  onTestMetronome,
  onTestSound,
  calibrationHost,
  onExportBackup,
  onImportBackup,
  onClearCache,
  onClose,
}: {
  initialTab?: SettingsTabId;
  initialDeviceSubTab?: DeviceSubTab;
  profileName: string;
  mascotId: MascotChoice;
  experienceMode: ExperienceMode;
  theme: ThemeId;
  startMode: StartMode;
  zoom: number;
  laneLayout: LaneLayoutMode;
  colored: boolean;
  pro: boolean;
  countIn: CountInStyle;
  countInAnimation: boolean;
  showSideMascot?: boolean;
  noteParticles?: boolean;
  themeAnimations?: boolean;
  streakGlow?: boolean;
  performanceMode?: CanvasPerformanceMode;
  sheetBgColor?: string | null;
  regionChoice: RegionChoice;
  regionLabel: string;
  regionAutomatic: boolean;
  festivity: FestivityChoice;
  visualEffects?: boolean;
  judgeDifficulty: JudgeDifficultyId;
  ghostNotes?: GhostNotesPref;
  timingTolerance?: TimingToleranceId;
  useUniversalStickingNotation: boolean;
  leftHanded: boolean;
  profileLocale: AppLocale;
  autoStickingDefault: boolean;
  showGrooveCard: boolean;
  bandFollowDrummer?: boolean;
  bindingBook: BindingBook;
  globalSettings: GlobalSettings;
  midiDevices: readonly MidiDevice[];
  midiSelectedId: string;
  midiStatus: MidiStatus;
  midiTransport?: MidiTransportId;
  midiError?: string | null;
  midiMonitor: string;
  lastMidiEvent: MidiMonitorEvent | null;
  isNativeMidi?: boolean;
  nativeMidiMode?: NativeMidiMode | null;
  profileCount: number;
  onProfileName: (name: string) => void;
  onMascot: (mascot: MascotChoice) => void;
  onExperienceMode: (next: ExperienceMode) => void;
  onTheme: (next: ThemeId) => void;
  onStartMode: (mode: StartMode) => void;
  onZoom: (value: number) => void;
  onLaneLayout: (mode: LaneLayoutMode) => void;
  onColored: (on: boolean) => void;
  onPro: (on: boolean) => void;
  onCountIn: (style: CountInStyle) => void;
  onCountInAnimation: (on: boolean) => void;
  onShowSideMascot?: (on: boolean) => void;
  onNoteParticles?: (on: boolean) => void;
  onThemeAnimations?: (on: boolean) => void;
  onStreakGlow?: (on: boolean) => void;
  onPerformanceMode?: (mode: CanvasPerformanceMode) => void;
  onSheetBgColor?: (hex: string | null) => void;
  onRegion: (choice: RegionChoice) => void;
  onFestivity: (choice: FestivityChoice) => void;
  onVisualEffects?: (on: boolean) => void;
  onJudgeDifficulty: (next: JudgeDifficultyId) => void;
  onGhostNotes?: (next: GhostNotesPref) => void;
  onTimingTolerance?: (next: TimingToleranceId) => void;
  onUniversalStickingNotation: (on: boolean) => void;
  onLeftHanded: (on: boolean) => void;
  onProfileLocale: (locale: AppLocale) => void;
  onAutoStickingDefault: (on: boolean) => void;
  onShowGrooveCard: (on: boolean) => void;
  onBandFollowDrummer?: (on: boolean) => void;
  onBindKeyboardKey?: (piece: PieceId, code: string) => void;
  onResetBindings?: () => void;
  onOpenPadMapping?: () => void;
  onSelectMidiDevice: (id: string) => void;
  onRefreshMidiDevices: () => void;
  onReconnectMidi?: () => void;
  onSetNativeMidiMode?: (mode: NativeMidiMode) => void;
  onReadNativeMidiStats?: () => Promise<MidiTransportStats | null>;
  onPatchGlobalMidi: (patch: Partial<GlobalMidiSettings>) => void;
  onPatchGlobalAudio: (patch: Partial<GlobalAudioSettings>) => void;
  onPatchGlobalSystem: (patch: Partial<GlobalSystemSettings>) => void;
  onTestMetronome: () => void;
  onTestSound: () => void;
  calibrationHost?: CalibrationHost;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; message: string };
  onClearCache: () => Promise<{ clearedStems: boolean; clearedModel: boolean }>;
  onClose: () => void;
}) {
  void _visualEffects;
  void _onVisualEffects;
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [deviceSubTab, setDeviceSubTab] = useState<DeviceSubTab>(initialDeviceSubTab);
  const [nameDraft, setNameDraft] = useState(profileName);
  const [capturingPiece, setCapturingPiece] = useState<PieceId | null>(null);

  const activeThemeDef = getThemeById(theme);
  const hasThemeAnims = themeHasAnimations(theme);
  const effectiveSheetColor = sheetBgColor ?? activeThemeDef.staff.paperBg;
  const activeTimingTolerance: TimingToleranceId =
    timingTolerance ?? defaultTimingToleranceForExperienceMode(experienceMode);
  const activeTimingMeta = TIMING_TOLERANCE_META[activeTimingTolerance];

  const keyboardShortcuts = PIECE_ORDER.map((id) => {
    const keyBinding = bindingBook[id].find((b) => b.kind === "keyboard");
    return { id, label: PIECES[id].label, key: keyBinding ? bindingLabel(keyBinding) : "—" };
  });

  // Inline keyboard shortcut capture inside Dispositivo -> Teclado
  useEffect(() => {
    if (!capturingPiece || !onBindKeyboardKey) return;
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.code === "Escape") {
        setCapturingPiece(null);
        return;
      }
      if (event.code) {
        onBindKeyboardKey(capturingPiece, event.code);
        setCapturingPiece(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [capturingPiece, onBindKeyboardKey]);

  function commitName() {
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== profileName) onProfileName(trimmed);
    else setNameDraft(profileName);
  }

  return (
    <Modal title={translate("configuracoes")} className="is-settings-modal" onClose={onClose}>
      <div className="settings-modal-root" data-screen="settings" data-settings-tab={activeTab}>
        <div className="settings-tabs-bar">
          <div className="settings-level-tabs is-four" role="tablist" aria-label={translate("abas_de_configuracoes")}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "gameplay"}
              className={`settings-level-tab${activeTab === "gameplay" ? " is-active" : ""}`}
              onClick={() => setActiveTab("gameplay")}
            >
              {translate("jogabilidade")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "visual"}
              className={`settings-level-tab${activeTab === "visual" ? " is-active" : ""}`}
              onClick={() => setActiveTab("visual")}
            >
              {translate("visual")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "device"}
              className={`settings-level-tab${activeTab === "device" ? " is-active" : ""}`}
              onClick={() => setActiveTab("device")}
            >
              {translate("dispositivo")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "profile"}
              className={`settings-level-tab${activeTab === "profile" ? " is-active" : ""}`}
              onClick={() => setActiveTab("profile")}
            >
              {translate("perfil")}
            </button>
          </div>
        </div>

        <div className="settings-tab-scroll">
        {/* ABA 4: PERFIL — apenas dados básicos definidos na criação do perfil (sem Tema) */}
        {activeTab === "profile" ? (
          <div className="settings" data-settings-panel="profile">
            <h3 className="settings-section-title">{translate("dados_do_perfil")}</h3>
            <div className="gset-url-row">
              <input
                type="text"
                className="gset-input"
                maxLength={24}
                aria-label={PROFILE_NAME_ARIA_LABEL()}
                title={PROFILE_NAME_TITLE()}
                placeholder={PROFILE_NAME_PLACEHOLDER()}
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                onBlur={commitName}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitName();
                  }
                }}
              />
              <button type="button" className="gset-btn" onClick={commitName}>
                {translate("salvar_nome")}
              </button>
            </div>

            <div className="choice-row" role="group" aria-label={translate("tipo_de_perfil")}>
              <span>{translate("tipo_de_perfil")}</span>
              {EXPERIENCE_MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`choice${experienceMode === opt.id ? " is-on" : ""}`}
                  aria-pressed={experienceMode === opt.id}
                  onClick={() => onExperienceMode(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="choice-row" role="group" aria-label={translate("mao_dominante")}>
              <span>{translate("mao_dominante")}</span>
              <button
                type="button"
                className={`choice${!leftHanded ? " is-on" : ""}`}
                aria-pressed={!leftHanded}
                onClick={() => onLeftHanded(false)}
              >
                {translate("destro_r_l")}
              </button>
              <button
                type="button"
                className={`choice${leftHanded ? " is-on" : ""}`}
                aria-pressed={leftHanded}
                onClick={() => onLeftHanded(true)}
              >
                {translate("canhoto_l_r")}
              </button>
            </div>

            <div className="gset-field">
              <span className="gset-field-label" id="settings-profile-language">{translate("profile_language")}</span>
              <LocaleChoiceGrid
                value={profileLocale}
                labelledBy="settings-profile-language"
                onChange={onProfileLocale}
              />
            </div>

            <div className="gset-field">
              <span className="gset-field-label">{translate("mascote_do_perfil")}</span>
              <MascotPicker
                value={mascotId}
                compact
                ariaLabel={translate("mascote_do_perfil")}
                onChange={onMascot}
              />
            </div>

            {FESTIVITIES_ENABLED ? (
              <>
                <div className="choice-row" role="group" aria-label={translate("regiao")}>
                  <span>{translate("regiao")}</span>
                  <button
                    type="button"
                    className={`choice${regionChoice === "auto" ? " is-on" : ""}`}
                    aria-pressed={regionChoice === "auto"}
                    onClick={() => onRegion("auto")}
                  >
                    {translate("automatico")}
                  </button>
                  {(Object.keys(REGION_LABEL) as RegionId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`choice${regionChoice === id ? " is-on" : ""}`}
                      aria-pressed={regionChoice === id}
                      onClick={() => onRegion(id)}
                    >
                      {REGION_LABEL[id]}
                    </button>
                  ))}
                  <small className="region-hint">
                    {regionLabel}
                    {regionAutomatic ? translate("detectado_automaticamente") : ""}
                  </small>
                </div>
                <div className="choice-row" role="group" aria-label={translate("decoracao_de_festas")}>
                  <span>{translate("decoracao_de_festas")}</span>
                  <button
                    type="button"
                    className={`choice${festivity === "auto" ? " is-on" : ""}`}
                    aria-pressed={festivity === "auto"}
                    onClick={() => onFestivity("auto")}
                  >
                    {translate("automatico")}
                  </button>
                  <button
                    type="button"
                    className={`choice${festivity === "off" ? " is-on" : ""}`}
                    aria-pressed={festivity === "off"}
                    onClick={() => onFestivity("off")}
                  >
                    {translate("desligado")}
                  </button>
                  {SEASONAL_THEMES.map((themeItem) => (
                    <button
                      key={themeItem.id}
                      type="button"
                      className={`choice${festivity === themeItem.id ? " is-on" : ""}`}
                      aria-pressed={festivity === themeItem.id}
                      onClick={() => onFestivity(themeItem.id as FestivityId)}
                    >
                      {themeItem.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {/* ABA 2: JOGABILIDADE (sem atalhos de teclado) */}
        {activeTab === "gameplay" ? (
          <div className="settings" data-settings-panel="gameplay">
            <h3 className="settings-section-title">{translate("leitura_e_notacao")}</h3>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={useUniversalStickingNotation}
                onChange={(event) => onUniversalStickingNotation(event.target.checked)}
              />
              <span>
                {translate("notacao_universal_de_maos_r_l")}
                <small className="settings-hint">{translate("quando_desativado_usa_o_padrao_do_idioma_d_e")}</small>
              </span>
            </label>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={autoStickingDefault}
                onChange={(event) => onAutoStickingDefault(event.target.checked)}
              />
              <span>
                {translate("maos_auto_r_l_por_padrao_em_musicas")}
                <small className="settings-hint">{translate("sugere_manulacao_automatica_ao_abrir_musicas_importadas")}</small>
              </span>
            </label>

            <h3 className="settings-section-title">{translate("dificuldade_e_pista")}</h3>
            <DifficultyPicker value={judgeDifficulty} onChange={onJudgeDifficulty} variant="settings" />
            <div className="choice-row" role="group" aria-label={translate("ghost_notes")}>
              <span>{translate("ghost_notes")}</span>
              {GHOST_NOTES_PREFS.map((id) => {
                const selected = ghostNotes === id;
                const label =
                  id === "auto"
                    ? translate("ghost_notes_auto")
                    : id === "optional"
                      ? translate("ghost_notes_opcionais")
                      : id === "required"
                        ? translate("ghost_notes_obrigatorias")
                        : translate("ghost_notes_esconder");
                return (
                  <button
                    key={id}
                    type="button"
                    className={`choice${selected ? " is-on" : ""}`}
                    aria-pressed={selected}
                    title={label}
                    onClick={() => onGhostNotes?.(id)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <small className="settings-hint">{translate("ghost_notes_hint")}</small>
            <div className="settings-tolerance-block" data-timing-tolerance={activeTimingTolerance}>
              <div className="choice-row" role="group" aria-label={translate("tolerancia_de_tempo")}>
                <span>{translate("tolerancia_de_tempo")}</span>
                {TIMING_TOLERANCE_ORDER.map((id) => {
                  const meta = TIMING_TOLERANCE_META[id];
                  const selected = activeTimingTolerance === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`choice${selected ? " is-on" : ""}`}
                      aria-pressed={selected}
                      title={`${meta.label}: ${meta.windowsText}`}
                      onClick={() => onTimingTolerance?.(id)}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
              <small className="settings-tolerance-legend">
                <strong>{activeTimingMeta.windowsText}</strong> — {activeTimingMeta.description}
              </small>
            </div>
            <label className="slider-row">
              {translate("velocidade_zoom_da_pista")}
              <input
                type="range"
                min={0.8}
                max={2}
                step={0.1}
                aria-label={translate("velocidade_e_zoom_da_pista")}
                value={zoom}
                onChange={(event) => onZoom(Number(event.target.value))}
              />
              <span className="val">{zoom.toFixed(1)}×</span>
            </label>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={showGrooveCard}
                onChange={(event) => onShowGrooveCard(event.target.checked)}
              />
              <span>
                {translate("cartao_do_groove")}
                <small className="settings-hint">{translate("exibe_o_resumo_visual_do_ritmo_quando_disponivel")}</small>
              </span>
            </label>
            <label className="touch-check">
              <input type="checkbox" checked={pro} onChange={(event) => onPro(event.target.checked)} />
              <span>
                {translate("modo_pro")}
                <small className="settings-hint">{translate("exibe_indicador_de_precisao_ms_e_contadores_p_b_e_no_hud")}</small>
              </span>
            </label>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={bandFollowDrummer}
                onChange={(event) => onBandFollowDrummer?.(event.target.checked)}
              />
              <span>
                {translate("baterista_noob_a_banda_precisa_se_adaptar_ao_tempo_dele")}
                <small className="settings-hint">
                  {translate("se_voce_tocar_em_um_ritmo_constante_mas_um_pouco_adianta")}
                </small>
              </span>
            </label>

            <div className="choice-row" role="group" aria-label={translate("contagem")}>
              <span>{translate("contagem")}</span>
              {COUNT_IN_STYLES.map((style) => (
                <button
                  key={style}
                  type="button"
                  className={`choice${countIn === style ? " is-on" : ""}`}
                  aria-pressed={countIn === style}
                  onClick={() => onCountIn(style)}
                >
                  {COUNT_IN_LABEL[style]}
                </button>
              ))}
            </div>
            <label className="slider-row">
              {translate("inicio")}
              <select
                aria-label={translate("inicio")}
                value={startMode}
                onChange={(event) => onStartMode(event.target.value as StartMode)}
              >
                {START_MODES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="touch-check">
              <input type="checkbox" checked={colored} onChange={(event) => onColored(event.target.checked)} />
              {translate("notas_coloridas")}
            </label>
          </div>
        ) : null}

        {/* ABA 2: VISUAL */}
        {activeTab === "visual" ? (
          <div className="settings" data-settings-panel="visual">
            <h3 className="settings-section-title">{translate("tema")}</h3>
            <div className="gset-field">
              <span className="gset-field-label">{translate("tema_visual")}</span>
              <ThemePickerButton
                value={theme}
                previewScope="root"
                placement="down"
                fullWidth
                ariaLabel={translate("tema_do_perfil")}
                onChange={onTheme}
              />
            </div>

            <h3 className="settings-section-title">{translate("exibicao_de_trilhas")}</h3>
            <div className="choice-row" role="group" aria-label={translate("exibicao_de_trilhas")}>
              <button
                type="button"
                className={`choice${laneLayout === "song" ? " is-on" : ""}`}
                aria-pressed={laneLayout === "song"}
                onClick={() => onLaneLayout("song")}
              >
                {translate("exibir_apenas_as_trilhas_da_musica")}
              </button>
              <button
                type="button"
                className={`choice${laneLayout === "kit" ? " is-on" : ""}`}
                aria-pressed={laneLayout === "kit"}
                onClick={() => onLaneLayout("kit")}
              >
                {translate("seguir_configuracao_do_meu_dispositivo")}
              </button>
            </div>

            <h3 className="settings-section-title">{translate("mascote_e_efeitos")}</h3>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={showSideMascot}
                onChange={(event) => onShowSideMascot?.(event.target.checked)}
              />
              <span>
                {translate("mascote_ao_lado")}
                <small className="settings-hint">{translate("exibe_o_mascote_ativo_no_palco_e_na_tela_de_resumo")}</small>
              </span>
            </label>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={countInAnimation}
                onChange={(event) => onCountInAnimation(event.target.checked)}
              />
              <span>
                {translate("mascote_no_count_in")}
                <small className="settings-hint">{translate("anima_o_mascote_tocando_baquetas_durante_a_contagem_inic")}</small>
              </span>
            </label>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={noteParticles}
                onChange={(event) => onNoteParticles?.(event.target.checked)}
              />
              <span>
                {translate("estrelinhas_particulas_junto_das_notas")}
                <small className="settings-hint">{translate("rastro_cintilante_e_faiscas_de_impacto_nas_notas")}</small>
              </span>
            </label>
            <label className={`touch-check${!hasThemeAnims ? " is-disabled" : ""}`}>
              <input
                type="checkbox"
                checked={hasThemeAnims && themeAnimations}
                disabled={!hasThemeAnims}
                onChange={(event) => onThemeAnimations?.(event.target.checked)}
              />
              <span>
                {translate("animacoes_do_tema")}
                <small className="settings-hint">
                  {hasThemeAnims
                    ? translate("nuvens_e_notas_musicais_flutuantes_do_tema_ceu_divertido")
                    : translate("indisponivel_para_hoje_apenas_o_tema_ceu_divertido_possu", { v0: activeThemeDef.label })}
                </small>
              </span>
            </label>
            <label className="touch-check">
              <input
                type="checkbox"
                checked={streakGlow}
                onChange={(event) => onStreakGlow?.(event.target.checked)}
              />
              <span>
                {translate("brilho_nas_trilhas_modo_rock_streak_glow")}
                <small className="settings-hint">
                  {translate("aura_energetica_pulsante_nas_trilhas_3d_e_2d_ao_alcancar")}
                </small>
              </span>
            </label>

            <h3 className="settings-section-title">{translate("desempenho_tablet")}</h3>
            <div className="settings-tolerance-block" data-performance-mode={performanceMode}>
              <div className="choice-row" role="group" aria-label={translate("modo_de_desempenho_grafico")}>
                <span>{translate("resolucao_da_pista")}</span>
                {CANVAS_PERFORMANCE_MODES.map((modeId) => {
                  const keys = CANVAS_PERFORMANCE_I18N_KEYS[modeId];
                  const label = translate(keys.labelKey);
                  const description = translate(keys.descriptionKey);
                  const selected = performanceMode === modeId;
                  return (
                    <button
                      key={modeId}
                      type="button"
                      className={`choice${selected ? " is-on" : ""}`}
                      aria-pressed={selected}
                      title={description}
                      onClick={() => onPerformanceMode?.(modeId)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <small className="settings-tolerance-legend">
                {translate(CANVAS_PERFORMANCE_I18N_KEYS[performanceMode].descriptionKey)}
              </small>
            </div>

            <h3 className="settings-section-title">{translate("partitura")}</h3>
            <div className="settings-sheet-bg-row">
              <label className="settings-color-pick">
                <span>{translate("cor_de_fundo_da_partitura")}</span>
                <input
                  type="color"
                  aria-label={translate("cor_de_fundo_da_partitura")}
                  value={effectiveSheetColor}
                  onChange={(event) => onSheetBgColor?.(event.target.value)}
                />
              </label>
              <div className="settings-color-swatches" role="group" aria-label={translate("cores_rapidas_da_partitura")}>
                {SHEET_BG_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    className={`settings-color-swatch${sheetBgColor === swatch.hex ? " is-active" : ""}`}
                    style={{ background: swatch.hex }}
                    aria-label={translate("fundo", { v0: swatch.label })}
                    title={swatch.label}
                    onClick={() => onSheetBgColor?.(swatch.hex)}
                  />
                ))}
              </div>
              <button
                type="button"
                className="gset-btn"
                disabled={sheetBgColor == null}
                onClick={() => onSheetBgColor?.(null)}
              >
                {translate("usar_padrao_do_tema")}
              </button>
            </div>
          </div>
        ) : null}

        {/* ABA 3: DISPOSITIVO (Áudio + MIDI + Teclado configurável + Sistema) */}
        {activeTab === "device" ? (
          <div className="gset-panel" data-settings-panel="device">
            <div className="settings-subtabs is-four" role="tablist" aria-label={translate("secoes_de_dispositivo")}>
              <button
                type="button"
                role="tab"
                aria-selected={deviceSubTab === "audio"}
                className={`settings-subtab${deviceSubTab === "audio" ? " is-active" : ""}`}
                onClick={() => setDeviceSubTab("audio")}
              >
                {translate("audio")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deviceSubTab === "midi"}
                className={`settings-subtab${deviceSubTab === "midi" ? " is-active" : ""}`}
                onClick={() => setDeviceSubTab("midi")}
              >
                MIDI
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deviceSubTab === "keyboard"}
                className={`settings-subtab${deviceSubTab === "keyboard" ? " is-active" : ""}`}
                onClick={() => setDeviceSubTab("keyboard")}
              >
                {translate("teclado")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={deviceSubTab === "system"}
                className={`settings-subtab${deviceSubTab === "system" ? " is-active" : ""}`}
                onClick={() => setDeviceSubTab("system")}
              >
                {translate("sistema")}
              </button>
            </div>

            {deviceSubTab === "keyboard" ? (
              <div className="settings-device-kbd">
                <section className="gset-card">
                  <div className="gset-card-head">
                    <div>
                      <h3 className="gset-card-title">{translate("atalhos_de_teclado")}</h3>
                      <p className="gset-card-sub">
                        {capturingPiece
                          ? translate("pressione_a_nova_tecla_para_esc_cancela", { v0: PIECES[capturingPiece].label })
                          : translate("toque_em_qualquer_peca_para_redefinir_a_tecla_de_entrada")}
                      </p>
                    </div>
                    {onResetBindings ? (
                      <button type="button" className="gset-btn" onClick={onResetBindings}>
                        {translate("restaurar_padrao")}
                      </button>
                    ) : null}
                  </div>
                  <div className="settings-kbd-grid" aria-label={translate("atalhos_de_teclado_configuraveis")}>
                    {keyboardShortcuts.map((item) => {
                      const listening = capturingPiece === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`settings-kbd-item is-btn${listening ? " is-listening" : ""}`}
                          aria-pressed={listening}
                          onClick={() =>
                            onBindKeyboardKey
                              ? setCapturingPiece((prev) => (prev === item.id ? null : item.id))
                              : onOpenPadMapping?.()
                          }
                        >
                          <span>{item.label}</span>
                          <kbd>{listening ? "…" : item.key}</kbd>
                        </button>
                      );
                    })}
                  </div>
                  {onOpenPadMapping ? (
                    <div className="settings-kbd-footer">
                      <button type="button" className="gset-btn is-accent" onClick={onOpenPadMapping}>
                        {translate("abrir_mapeamento_avancado_midi_cores_teclado")}
                      </button>
                    </div>
                  ) : null}
                </section>
              </div>
            ) : deviceSubTab === "midi" ? (
              <GlobalMidiTab
                settings={globalSettings.midi}
                devices={midiDevices}
                selectedDeviceId={midiSelectedId}
                midiStatus={midiStatus}
                midiTransport={midiTransport}
                midiError={midiError}
                midiMonitor={midiMonitor}
                lastMidiEvent={lastMidiEvent}
                isNativeMidi={isNativeMidi}
                nativeMidiMode={nativeMidiMode}
                showPadMappingAction={Boolean(onOpenPadMapping)}
                onSelectDevice={onSelectMidiDevice}
                onRefreshDevices={onRefreshMidiDevices}
                onReconnectMidi={onReconnectMidi}
                onSetNativeMidiMode={onSetNativeMidiMode}
                onReadNativeMidiStats={onReadNativeMidiStats}
                onOpenPadMapping={onOpenPadMapping}
                onChange={onPatchGlobalMidi}
              />
            ) : deviceSubTab === "audio" ? (
              <GlobalAudioTab
                settings={globalSettings.audio}
                onChange={onPatchGlobalAudio}
                onTestMetronome={onTestMetronome}
                onTestSound={onTestSound}
                calibrationHost={calibrationHost}
              />
            ) : (
              <GlobalSystemTab
                settings={globalSettings.system}
                profileCount={profileCount}
                onChange={onPatchGlobalSystem}
                onExportBackup={onExportBackup}
                onImportBackup={onImportBackup}
                onClearCache={onClearCache}
              />
            )}
          </div>
        ) : null}
        </div>
        <footer className="settings-build-footer">
          <BuildStamp />
        </footer>
      </div>
    </Modal>
  );
}
