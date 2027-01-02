import type { MidiStatus } from "./midiMap";

/** Cross-platform MIDI transport identifier (extensible to iOS CoreMIDI / Desktop). */
export type MidiTransportId =
  | "web-midi"
  | "android-usb-raw"
  | "android-midi-manager"
  | "ios-coremidi";

/** Runtime-selectable native Android MIDI transport engine. */
export type NativeMidiMode = "usb-raw" | "midi-manager";

export type MidiDeviceInfo = {
  id: string;
  name: string;
  manufacturer: string;
};

/**
 * Compact decoded MIDI message item delivered in batches from any transport
 * so simultaneous chord strikes arrive together without extra bridge round-trips.
 */
export type MidiMessageItem = {
  readonly status: number;
  readonly data1: number;
  readonly data2: number;
  /** Event timestamp in milliseconds (mapped onto `performance.now()` when available). */
  readonly timestampMs: number | null;
};

/** Low-level atomic transport diagnostics exposed by native plugins for Trace v2 cross-checks. */
export type MidiTransportStats = {
  mode: NativeMidiMode | "web-midi";
  connected: boolean;
  deviceName: string;
  vendorId: number;
  productId: number;
  maxPacketSize: number;
  rawBulkReads: number;
  rawUsbPackets: number;
  rawNoteOnCount: number;
  rawNoteOffCount: number;
  clockFilteredCount: number;
  multiPacketReads: number;
  usbReadErrors: number;
};

export type MidiTransportCallbacks = {
  /** Called with 1..N decoded MIDI messages extracted from the same USB transfer / event. */
  onBatch: (messages: readonly MidiMessageItem[], packetBytes?: number) => void;
  onDevices?: (devices: MidiDeviceInfo[], selectedId: string) => void;
  onStatus?: (status: MidiStatus, errorDetail?: string | null) => void;
  onMonitor?: (text: string) => void;
};

/**
 * Platform-agnostic MIDI transport contract consumed by `InputHub`.
 * Keeps 100% of game logic, crosstalk filtering, debounce, and hit judgment decoupled
 * from Web MIDI vs Android USB Host vs Android MidiManager vs future iOS CoreMIDI.
 */
export interface MidiTransport {
  readonly id: MidiTransportId;
  readonly isNative: boolean;
  init(force?: boolean): Promise<boolean>;
  selectDevice(id: string): Promise<boolean>;
  refreshDevices(): Promise<void>;
  reconnect(): Promise<boolean>;
  disconnect(): Promise<void> | void;
  setPreferredDeviceId?(id: string): void;
  setMode?(mode: NativeMidiMode): Promise<boolean>;
  getMode?(): NativeMidiMode | null;
  getStats?(): Promise<MidiTransportStats | null>;
  resetStats?(): Promise<void>;
  getLastStats?(): MidiTransportStats | null;
  getStatus(): MidiStatus;
  getError(): string | null;
  getDevices(): MidiDeviceInfo[];
  getSelectedDeviceId(): string;
  getActiveDeviceInfo(): MidiDeviceInfo | null;
}

/** Tuple format emitted over the Capacitor bridge: `[status, data1, data2, timestampMs]`. */
export type NativeMidiMessageTuple = readonly [number, number, number, number];

export function isNativeMidiMode(value: unknown): value is NativeMidiMode {
  return value === "usb-raw" || value === "midi-manager";
}

export function nativeModeToTransportId(mode: NativeMidiMode): MidiTransportId {
  return mode === "midi-manager" ? "android-midi-manager" : "android-usb-raw";
}

/**
 * Maps a native monotonic timestamp (`SystemClock.elapsedRealtimeNanos() / 1e6`) onto the
 * WebView's `performance.now()` timebase while preserving timestamps that are already in the
 * same epoch (e.g., unit tests or browser `event.timeStamp`).
 */
export class MonotonicClockBridge {
  private offsetMs: number | null = null;

  reset() {
    this.offsetMs = null;
  }

  toPerfNowMs(nativeTimestampMs: number | null | undefined, perfNowMs: number): number | null {
    if (nativeTimestampMs == null || !Number.isFinite(nativeTimestampMs)) return null;
    // Already in the same epoch as performance.now() (within 60 s) -> preserve exact timestamp.
    if (Math.abs(perfNowMs - nativeTimestampMs) < 60_000) {
      return nativeTimestampMs;
    }
    const sampleOffset = perfNowMs - nativeTimestampMs;
    if (this.offsetMs === null) {
      this.offsetMs = sampleOffset;
    } else if (sampleOffset < this.offsetMs) {
      // Lower sampleOffset means a faster bridge delivery -> tighten offset toward true zero lag.
      this.offsetMs = sampleOffset;
    } else if (sampleOffset - this.offsetMs > 5_000) {
      // Re-anchor if the device slept / clock jumped dramatically.
      this.offsetMs = sampleOffset;
    }
    return nativeTimestampMs + this.offsetMs;
  }
}

/** Parse compact `[status, d1, d2, timestampMs]` tuples into `MidiMessageItem[]`. */
export function decodeNativeMidiTuples(
  tuples: readonly NativeMidiMessageTuple[] | undefined | null,
  clockBridge: MonotonicClockBridge,
  perfNowMs: number,
  out: MidiMessageItem[] = [],
): MidiMessageItem[] {
  out.length = 0;
  if (!Array.isArray(tuples) || tuples.length === 0) return out;
  for (let i = 0; i < tuples.length; i++) {
    const entry = tuples[i];
    if (!Array.isArray(entry) || entry.length < 3) continue;
    const status = Number(entry[0]) & 0xff;
    const data1 = Number(entry[1]) & 0x7f;
    const data2 = Number(entry[2]) & 0x7f;
    const rawTs = entry.length >= 4 && typeof entry[3] === "number" ? entry[3] : null;
    const timestampMs = clockBridge.toPerfNowMs(rawTs, perfNowMs);
    out.push({ status, data1, data2, timestampMs });
  }
  return out;
}

export function sanitizeTransportStats(raw: Partial<MidiTransportStats> | null | undefined): MidiTransportStats | null {
  if (!raw || typeof raw !== "object") return null;
  const mode =
    raw.mode === "usb-raw" || raw.mode === "midi-manager" || raw.mode === "web-midi"
      ? raw.mode
      : "usb-raw";
  return {
    mode,
    connected: Boolean(raw.connected),
    deviceName: typeof raw.deviceName === "string" ? raw.deviceName : "",
    vendorId: toNonNegInt(raw.vendorId),
    productId: toNonNegInt(raw.productId),
    maxPacketSize: toNonNegInt(raw.maxPacketSize),
    rawBulkReads: toNonNegInt(raw.rawBulkReads),
    rawUsbPackets: toNonNegInt(raw.rawUsbPackets),
    rawNoteOnCount: toNonNegInt(raw.rawNoteOnCount),
    rawNoteOffCount: toNonNegInt(raw.rawNoteOffCount),
    clockFilteredCount: toNonNegInt(raw.clockFilteredCount),
    multiPacketReads: toNonNegInt(raw.multiPacketReads),
    usbReadErrors: toNonNegInt(raw.usbReadErrors),
  };
}

function toNonNegInt(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}
