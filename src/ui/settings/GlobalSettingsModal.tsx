import { translate } from "../../i18n/runtime";
import { useEffect, useState } from "react";
import type { MidiDevice, MidiMonitorEvent } from "../../input/InputHub";
import type { MidiStatus } from "../../input/midiMap";
import type { MidiTransportId, MidiTransportStats, NativeMidiMode } from "../../input/midiTransport";
import type {
  GlobalAudioSettings,
  GlobalMidiSettings,
  GlobalSettings,
  GlobalSystemSettings,
} from "../../prefs/globalSettings";
import { BuildStamp } from "../BuildStamp";
import { GlobalAudioTab } from "./GlobalAudioTab";
import { GlobalMidiTab } from "./GlobalMidiTab";
import { GlobalSystemTab } from "./GlobalSystemTab";
import type { CalibrationHost } from "./LatencyCalibrator";
import "./settingsModal.css";

export type GlobalSettingsTabId = "midi" | "audio" | "system";

export function GlobalSettingsModal({
  initialTab = "midi",
  settings,
  devices,
  selectedDeviceId,
  midiStatus,
  midiTransport = "web-midi",
  midiError = null,
  midiMonitor,
  lastMidiEvent,
  isNativeMidi = false,
  nativeMidiMode = null,
  profileCount,
  onSelectDevice,
  onRefreshDevices,
  onReconnectMidi,
  onSetNativeMidiMode,
  onReadNativeMidiStats,
  onOpenPadMapping,
  onPatchMidi,
  onPatchAudio,
  onPatchSystem,
  onTestMetronome,
  onTestSound,
  calibrationHost,
  onExportBackup,
  onImportBackup,
  onClearCache,
  onOpenDrumMasterAdmin,
  onClose,
}: {
  initialTab?: GlobalSettingsTabId;
  settings: GlobalSettings;
  devices: readonly MidiDevice[];
  selectedDeviceId: string;
  midiStatus: MidiStatus;
  midiTransport?: MidiTransportId;
  midiError?: string | null;
  midiMonitor: string;
  lastMidiEvent: MidiMonitorEvent | null;
  isNativeMidi?: boolean;
  nativeMidiMode?: NativeMidiMode | null;
  profileCount: number;
  onSelectDevice: (id: string) => void;
  onRefreshDevices: () => void;
  onReconnectMidi?: () => void;
  onSetNativeMidiMode?: (mode: NativeMidiMode) => void;
  onReadNativeMidiStats?: () => Promise<MidiTransportStats | null>;
  onOpenPadMapping: () => void;
  onPatchMidi: (patch: Partial<GlobalMidiSettings>) => void;
  onPatchAudio: (patch: Partial<GlobalAudioSettings>) => void;
  onPatchSystem: (patch: Partial<GlobalSystemSettings>) => void;
  onTestMetronome: () => void;
  onTestSound: () => void;
  calibrationHost?: CalibrationHost;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; message: string };
  onClearCache: () => Promise<{ clearedStems: boolean; clearedModel: boolean }>;
  onOpenDrumMasterAdmin?: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<GlobalSettingsTabId>(initialTab);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="gset-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-settings-title"
      data-screen="global-settings"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="gset-dialog">
        <header className="gset-header">
          <div>
            <h2 id="global-settings-title" className="gset-title">
              {translate("configuracoes_globais_2")}
            </h2>
            <p className="gset-subtitle">{translate("hardware_audio_e_sistema_compartilhados_por_todos_os_per")}</p>
          </div>
          <button type="button" className="gset-close" aria-label={translate("fechar_configuracoes_globais")} onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="gset-tabs" role="tablist" aria-label={translate("abas_de_configuracoes_globais")}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "midi"}
            className={`gset-tab${tab === "midi" ? " is-active" : ""}`}
            onClick={() => setTab("midi")}
          >
            MIDI
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "audio"}
            className={`gset-tab${tab === "audio" ? " is-active" : ""}`}
            onClick={() => setTab("audio")}
          >
            {translate("audio")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "system"}
            className={`gset-tab${tab === "system" ? " is-active" : ""}`}
            onClick={() => setTab("system")}
          >
            {translate("sistema")}
          </button>
        </div>

        <div className="gset-body">
          {tab === "midi" ? (
            <GlobalMidiTab
              settings={settings.midi}
              devices={devices}
              selectedDeviceId={selectedDeviceId}
              midiStatus={midiStatus}
              midiTransport={midiTransport}
              midiError={midiError}
              midiMonitor={midiMonitor}
              lastMidiEvent={lastMidiEvent}
              isNativeMidi={isNativeMidi}
              nativeMidiMode={nativeMidiMode}
              showPadMappingAction
              onSelectDevice={onSelectDevice}
              onRefreshDevices={onRefreshDevices}
              onReconnectMidi={onReconnectMidi}
              onSetNativeMidiMode={onSetNativeMidiMode}
              onReadNativeMidiStats={onReadNativeMidiStats}
              onOpenPadMapping={onOpenPadMapping}
              onChange={onPatchMidi}
            />
          ) : tab === "audio" ? (
            <GlobalAudioTab
              settings={settings.audio}
              onChange={onPatchAudio}
              onTestMetronome={onTestMetronome}
              onTestSound={onTestSound}
              calibrationHost={calibrationHost}
            />
          ) : (
            <GlobalSystemTab
              settings={settings.system}
              profileCount={profileCount}
              onChange={onPatchSystem}
              onExportBackup={onExportBackup}
              onImportBackup={onImportBackup}
              onClearCache={onClearCache}
              onOpenDrumMasterAdmin={onOpenDrumMasterAdmin}
            />
          )}
        </div>

        <footer className="gset-footer">
          <BuildStamp />
          <button type="button" className="gset-btn is-accent" onClick={onClose}>
            {translate("concluir")}
          </button>
        </footer>
      </div>
    </div>
  );
}
