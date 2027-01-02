import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { translate } from "../i18n/runtime";
import type { MidiStatus } from "./midiMap";
import {
  decodeNativeMidiTuples,
  isNativeMidiMode,
  MonotonicClockBridge,
  nativeModeToTransportId,
  sanitizeTransportStats,
  type MidiDeviceInfo,
  type MidiMessageItem,
  type MidiTransport,
  type MidiTransportCallbacks,
  type MidiTransportId,
  type MidiTransportStats,
  type NativeMidiMessageTuple,
  type NativeMidiMode,
} from "./midiTransport";

export type NativeMidiBatchEvent = {
  /** Compact tuples: `[status, data1, data2, timestampMs]`. */
  messages: NativeMidiMessageTuple[];
  /** Optional raw USB transfer byte length (for Trace v2 diagnostics). */
  packetBytes?: number;
};

export type NativeMidiConnectionEvent = {
  mode: NativeMidiMode;
  status?: MidiStatus;
  connected: boolean;
  deviceId?: string;
  deviceName?: string;
  manufacturer?: string;
  error?: string | null;
  devices?: MidiDeviceInfo[];
  stats?: Partial<MidiTransportStats>;
};

export type NativeMidiStateResult = NativeMidiConnectionEvent;

export interface NativeMidiPlugin {
  start(options: { mode: NativeMidiMode }): Promise<NativeMidiStateResult>;
  stop(): Promise<void>;
  setMode(options: { mode: NativeMidiMode }): Promise<NativeMidiStateResult>;
  reconnect(): Promise<NativeMidiStateResult>;
  getStats(): Promise<MidiTransportStats>;
  resetStats(): Promise<void>;
  addListener(
    eventName: "midiBatch",
    listenerFunc: (event: NativeMidiBatchEvent) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "connectionChanged",
    listenerFunc: (event: NativeMidiConnectionEvent) => void,
  ): Promise<PluginListenerHandle>;
}

const NativeMidi = registerPlugin<NativeMidiPlugin>("NativeMidi");

/**
 * True only inside the Capacitor Android/native shell when `NativeMidiPlugin` is registered.
 * Always `false` in standard Web browsers (desktop Chrome, Pixel Chrome, Safari, Vitest).
 */
export function isNativeMidiAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("NativeMidi");
  } catch {
    return false;
  }
}

export class NativeMidiTransport implements MidiTransport {
  readonly isNative = true;
  private mode: NativeMidiMode;
  private status: MidiStatus = "disconnected";
  private errorDetail: string | null = null;
  private devices: MidiDeviceInfo[] = [];
  private selectedId = "";
  private activeDevice: MidiDeviceInfo | null = null;
  private lastStats: MidiTransportStats | null = null;
  private batchHandle: PluginListenerHandle | null = null;
  private connHandle: PluginListenerHandle | null = null;
  private listenersAttached = false;
  private readonly clockBridge = new MonotonicClockBridge();
  private readonly decodedScratch: MidiMessageItem[] = [];
  private readonly plugin: NativeMidiPlugin;
  private readonly callbacks: MidiTransportCallbacks;

  constructor(
    callbacks: MidiTransportCallbacks,
    options?: {
      initialMode?: NativeMidiMode;
      plugin?: NativeMidiPlugin;
    },
  ) {
    this.callbacks = callbacks;
    this.mode = options?.initialMode && isNativeMidiMode(options.initialMode) ? options.initialMode : "usb-raw";
    this.plugin = options?.plugin ?? NativeMidi;
  }

  get id(): MidiTransportId {
    return nativeModeToTransportId(this.mode);
  }

  getMode(): NativeMidiMode {
    return this.mode;
  }

  getStatus(): MidiStatus {
    return this.status;
  }

  getError(): string | null {
    return this.errorDetail;
  }

  getDevices(): MidiDeviceInfo[] {
    return this.devices;
  }

  getSelectedDeviceId(): string {
    return this.selectedId;
  }

  getActiveDeviceInfo(): MidiDeviceInfo | null {
    return this.activeDevice;
  }

  getLastStats(): MidiTransportStats | null {
    return this.lastStats;
  }

  async init(force = false): Promise<boolean> {
    if (force) {
      this.clockBridge.reset();
    }
    await this.ensureListeners();
    try {
      const result = await this.plugin.start({ mode: this.mode });
      this.applyState(result);
      return this.status === "connected";
    } catch (err) {
      this.applyError(err);
      return false;
    }
  }

  async setMode(mode: NativeMidiMode): Promise<boolean> {
    if (!isNativeMidiMode(mode)) return false;
    this.mode = mode;
    this.clockBridge.reset();
    await this.ensureListeners();
    try {
      const result = await this.plugin.setMode({ mode });
      this.applyState(result);
      return this.status === "connected";
    } catch (err) {
      this.applyError(err);
      return false;
    }
  }

  async selectDevice(id: string): Promise<boolean> {
    if (!id) {
      await this.disconnect();
      return false;
    }
    return this.reconnect();
  }

  async refreshDevices(): Promise<void> {
    await this.reconnect();
  }

  async reconnect(): Promise<boolean> {
    this.clockBridge.reset();
    await this.ensureListeners();
    try {
      const result = await this.plugin.reconnect();
      this.applyState(result);
      return this.status === "connected";
    } catch (err) {
      this.applyError(err);
      return false;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.plugin.stop();
    } catch {
      /* ignore teardown errors */
    }
    await this.removeListeners();
    this.clockBridge.reset();
    this.status = "disconnected";
    this.selectedId = "";
    this.activeDevice = null;
    this.callbacks.onStatus?.(this.status, this.errorDetail);
    this.callbacks.onDevices?.(this.devices, "");
  }

  async getStats(): Promise<MidiTransportStats | null> {
    try {
      const stats = sanitizeTransportStats(await this.plugin.getStats());
      if (stats) this.lastStats = stats;
      return stats;
    } catch {
      return this.lastStats;
    }
  }

  async resetStats(): Promise<void> {
    try {
      await this.plugin.resetStats();
      await this.getStats();
    } catch {
      /* ignore reset failures */
    }
  }

  private async ensureListeners() {
    if (this.listenersAttached) return;
    this.listenersAttached = true;
    this.batchHandle = await this.plugin.addListener("midiBatch", (event) => {
      const perfNow = typeof performance !== "undefined" ? performance.now() : Date.now();
      const decoded = decodeNativeMidiTuples(
        event?.messages,
        this.clockBridge,
        perfNow,
        this.decodedScratch,
      );
      if (decoded.length === 0) return;
      this.callbacks.onBatch(decoded, event?.packetBytes);
    });
    this.connHandle = await this.plugin.addListener("connectionChanged", (event) => {
      this.applyState(event);
    });
  }

  private async removeListeners() {
    this.listenersAttached = false;
    const bh = this.batchHandle;
    const ch = this.connHandle;
    this.batchHandle = null;
    this.connHandle = null;
    try {
      await bh?.remove();
    } catch {
      /* ignore */
    }
    try {
      await ch?.remove();
    } catch {
      /* ignore */
    }
  }

  private applyState(state: NativeMidiStateResult | null | undefined) {
    if (!state) return;
    if (isNativeMidiMode(state.mode)) {
      this.mode = state.mode;
    }
    const stats = sanitizeTransportStats(state.stats);
    if (stats) this.lastStats = stats;

    const reportedDevices = Array.isArray(state.devices)
      ? state.devices
          .filter((d) => d && typeof d.id === "string")
          .map((d) => ({
            id: d.id,
            name: d.name || d.id,
            manufacturer: d.manufacturer || "",
          }))
      : [];

    const activeName = state.deviceName || stats?.deviceName || "";
    const activeId = state.deviceId || (state.connected && activeName ? `native:${this.mode}` : "");
    if (state.connected && activeId) {
      const active: MidiDeviceInfo = {
        id: activeId,
        name: activeName || "USB MIDI",
        manufacturer: state.manufacturer || "",
      };
      this.activeDevice = active;
      this.selectedId = active.id;
      this.devices = reportedDevices.some((d) => d.id === active.id)
        ? reportedDevices
        : [active, ...reportedDevices];
    } else {
      this.activeDevice = null;
      this.selectedId = "";
      this.devices = reportedDevices;
    }

    this.errorDetail = state.error ? String(state.error) : null;
    if (state.status) {
      this.status = state.status;
    } else if (state.connected) {
      this.status = "connected";
    } else if (this.errorDetail) {
      this.status = "error";
    } else if (this.devices.length > 0) {
      this.status = "available";
    } else {
      this.status = "disconnected";
    }

    this.callbacks.onStatus?.(this.status, this.errorDetail);
    this.callbacks.onDevices?.(this.devices, this.selectedId);
    if (this.status === "connected" && this.activeDevice) {
      this.callbacks.onMonitor?.(translate("conectado", { v0: this.activeDevice.name }));
    } else if (this.errorDetail) {
      this.callbacks.onMonitor?.(translate("erro_ao_iniciar_midi_o_teclado_segue_ativo", { v0: this.errorDetail }));
    }
  }

  private applyError(err: unknown) {
    const detail =
      err instanceof Error
        ? `${err.name}: ${err.message}`
        : typeof err === "string"
          ? err
          : translate("erro_desconhecido");
    this.errorDetail = detail;
    this.status = "error";
    this.activeDevice = null;
    this.selectedId = "";
    this.callbacks.onStatus?.(this.status, this.errorDetail);
    this.callbacks.onDevices?.(this.devices, "");
    this.callbacks.onMonitor?.(translate("erro_ao_iniciar_midi_o_teclado_segue_ativo", { v0: detail }));
  }
}
