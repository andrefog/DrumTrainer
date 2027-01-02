import { translate } from "../i18n/runtime";
import type { AudioClock } from "../audio/AudioClock";
import { hitTrace } from "../debug/hitTrace";
import type { HitJudge } from "../judge/HitJudge";
import { PIECE_ORDER, PIECES } from "../pieces/mapping";
import {
  DEFAULT_DEBOUNCE_MS,
  DEFAULT_GHOST_MIN_VELOCITY,
  DEFAULT_MIN_VELOCITY,
  DEFAULT_MIN_VELOCITY_BY_PIECE,
} from "../prefs/globalSettings";
import { shouldDropBelowGhostFloor } from "./velocityGate";
import type { PieceId } from "../types/score";
import { BindingStore, bookFromLegacy, type Binding, type InputKind } from "./bindings";
import { CrosstalkFilter } from "./crosstalk";
import type { InputSource } from "./hitAudio";
import { detectKitProfile } from "./kitProfile";
import { PadMap, browserMidiStorage, type MidiStatus } from "./midiMap";
import type {
  MidiMessageItem,
  MidiTransport,
  MidiTransportId,
  MidiTransportStats,
  NativeMidiMode,
} from "./midiTransport";
import { isNativeMidiAvailable, NativeMidiTransport } from "./nativeMidiTransport";

export type MidiDevice = { id: string; name: string; manufacturer: string };

export type MidiMonitorEvent = {
  rawNote: number;
  piece: PieceId | null;
  pieceLabel: string;
  velocity: number;
  ignoredReason: string | null;
  timestamp: number;
};

/** Pure velocity gate used to drop ghost/crosstalk MIDI hits below the configured floor. */
export function shouldIgnoreMidiVelocity(velocity: number, minVelocity: number): boolean {
  return velocity < Math.max(0, Math.min(127, minVelocity));
}

/** Resolve the effective minimum velocity threshold for a piece (`minVelocityByPiece[piece] ?? globalMinVelocity`). */
export function effectiveMinVelocityForPiece(
  piece: PieceId | null,
  globalMinVelocity: number,
  minVelocityByPiece?: Partial<Record<PieceId, number>>,
): number {
  if (piece && minVelocityByPiece) {
    const override = minVelocityByPiece[piece];
    if (typeof override === "number" && Number.isFinite(override)) {
      return Math.max(0, Math.min(127, Math.round(override)));
    }
  }
  return Math.max(0, Math.min(127, Math.round(globalMinVelocity)));
}

/** Max callback scheduling lag (ms) safe to compensate in hit timing without trusting bogus epochs. */
export const MAX_COMPENSABLE_CALLBACK_LAG_MS = 100;

/**
 * Clamp a measured Web MIDI callback lag (`performance.now() - event.timeStamp`) to the safe
 * compensation range `(0, 100] ms`, returning `0` when negative, zero, NaN, or out of range.
 */
export function sanitizeCallbackLagMs(rawLagMs: number | null | undefined): number {
  if (rawLagMs == null || !Number.isFinite(rawLagMs)) return 0;
  return rawLagMs > 0 && rawLagMs <= MAX_COMPENSABLE_CALLBACK_LAG_MS ? rawLagMs : 0;
}

/**
 * Zero-allocation MIDI 1.0 packet parser supporting multi-message `MIDIMessageEvent.data` buffers:
 * - System Real-Time 1-byte messages (`0xF8..0xFF`: MIDI Clock, Active Sensing, etc.), even interleaved
 * - Channel Voice 2-byte (`0xC0..0xDF`) and 3-byte (`0x80..0xBF`, `0xE0..0xEF`) messages
 * - System Common (`0xF1..0xF7`) and SysEx (`0xF0..0xF7`)
 * - Running Status inside the same packet
 * Returns the total number of decoded MIDI messages.
 */
export function forEachMidiMessage(
  data: Uint8Array,
  onMessage: (status: number, d1: number, d2: number) => void,
): number {
  const len = data.length;
  let i = 0;
  let runningStatus = 0;
  let count = 0;

  while (i < len) {
    const b = data[i];

    // 1. System Real-Time (0xF8..0xFF): 1 byte, never alters runningStatus
    if (b >= 0xf8) {
      count += 1;
      onMessage(b, 0, 0);
      i += 1;
      continue;
    }

    // 2. SysEx (0xF0 ... 0xF7): clears runningStatus, skips payload while preserving interleaved real-time
    if (b === 0xf0) {
      runningStatus = 0;
      count += 1;
      onMessage(0xf0, 0, 0);
      i += 1;
      while (i < len) {
        const sb = data[i];
        if (sb >= 0xf8) {
          count += 1;
          onMessage(sb, 0, 0);
          i += 1;
          continue;
        }
        if (sb === 0xf7) {
          i += 1;
          break;
        }
        if (sb >= 0x80) {
          // Terminated implicitly by a new non-realtime status byte; leave `i` on it.
          break;
        }
        i += 1;
      }
      continue;
    }

    // 3. System Common (0xF1..0xF7): clears runningStatus
    if (b >= 0xf1) {
      runningStatus = 0;
      const expectedData = b === 0xf2 ? 2 : b === 0xf1 || b === 0xf3 ? 1 : 0;
      i += 1;
      let d1 = 0;
      let d2 = 0;
      let read = 0;
      while (read < expectedData && i < len) {
        const nb = data[i];
        if (nb >= 0xf8) {
          count += 1;
          onMessage(nb, 0, 0);
          i += 1;
          continue;
        }
        if (nb >= 0x80) break;
        if (read === 0) d1 = nb;
        else d2 = nb;
        read += 1;
        i += 1;
      }
      count += 1;
      onMessage(b, d1, d2);
      continue;
    }

    // 4. Channel Voice status (0x80..0xEF) or Running Status data byte (< 0x80)
    let status: number;
    let d1 = 0;
    let d2 = 0;
    let read = 0;
    if (b >= 0x80) {
      status = b;
      runningStatus = b;
      i += 1;
    } else if (runningStatus >= 0x80 && runningStatus < 0xf0) {
      status = runningStatus;
      d1 = b;
      read = 1;
      i += 1;
    } else {
      // Stray data byte without running status
      i += 1;
      continue;
    }

    const cmd = status & 0xf0;
    const expectedData = cmd === 0xc0 || cmd === 0xd0 ? 1 : 2;
    while (read < expectedData && i < len) {
      const nb = data[i];
      if (nb >= 0xf8) {
        count += 1;
        onMessage(nb, 0, 0);
        i += 1;
        continue;
      }
      if (nb >= 0x80) break;
      if (read === 0) d1 = nb;
      else d2 = nb;
      read += 1;
      i += 1;
    }
    if (read === expectedData) {
      count += 1;
      onMessage(status, d1, d2);
    }
  }

  return count;
}

/**
 * Classify errors thrown by `navigator.requestMIDIAccess({ sysex: false })`.
 * Only true permission rejections (`SecurityError` / `NotAllowedError`) map to `"denied"`;
 * all other errors map to `"error"` with the real `err.name: err.message` preserved for diagnostics.
 */
export function classifyMidiInitError(err: unknown): {
  status: "denied" | "error";
  detail: string;
} {
  let name = "";
  let message = "";
  if (err && typeof err === "object") {
    if ("name" in err && typeof (err as { name: unknown }).name === "string") {
      name = (err as { name: string }).name.trim();
    }
    if ("message" in err && typeof (err as { message: unknown }).message === "string") {
      message = (err as { message: string }).message.trim();
    }
  } else if (err != null) {
    message = String(err).trim();
  }
  const detail = name ? (message ? translate("msg_b6702e69", { name, message }) : name) : message || translate("erro_desconhecido");
  if (name === translate("securityerror") || name === translate("notallowederror")) {
    return { status: "denied", detail };
  }
  return { status: "error", detail };
}

export type InputListeners = {
  onMidiMonitor?: (text: string) => void;
  onMidiEvent?: (event: MidiMonitorEvent) => void;
  onDevices?: (devices: MidiDevice[], selectedId: string) => void;
  onStatus?: (status: MidiStatus, errorDetail?: string | null) => void;
  onHit?: (text: string) => void;
  onPiece?: (piece: PieceId) => void;
  onMap?: () => void;
  onLearn?: (piece: PieceId | null) => void;
  onKind?: (kind: InputKind) => void;
  onTransport?: (transportId: MidiTransportId) => void;
};

export class InputHub {
  midiAccess: MIDIAccess | null = null;
  activeInput: MIDIInput | null = null;
  selectedId = "";
  /** Kit preset chosen from the connected port name. XL notes apply when this is the XL. */
  presetId = "generic";
  status: MidiStatus = "disconnected";
  /** Real browser error (`name: message`) when Web MIDI init or port attachment fails. */
  midiError: string | null = null;
  learnPiece: PieceId | null = null;
  lastKind: InputKind | null = null;
  readonly pads = new PadMap(browserMidiStorage);
  readonly bindings: BindingStore;
  readonly crosstalk = new CrosstalkFilter();
  debounceMs = DEFAULT_DEBOUNCE_MS;
  minVelocity = DEFAULT_MIN_VELOCITY;
  ghostMinVelocity = DEFAULT_GHOST_MIN_VELOCITY;
  minVelocityByPiece: Partial<Record<PieceId, number>> = { ...DEFAULT_MIN_VELOCITY_BY_PIECE };
  listeners: InputListeners = {};
  /** Preferred persisted MIDI device id used for automatic selection on connect. */
  private preferredDeviceId = "";
  /** Monotonic generation token to discard superseded async `input.open()` completions. */
  private selectGen = 0;
  /** Optional modal/mode interceptor that receives debounced hits instead of HitJudge. */
  private hitInterceptor:
    | ((pieceId: PieceId, velocity: number, source: InputSource, callbackLagMs?: number) => void)
    | null = null;
  /** Optional predicate for isolated modes (e.g. WaitMode) indicating whether a piece is expected right now. */
  private expectedPieceInterceptor: ((pieceId: PieceId) => boolean) | null = null;
  /** Optional predicate for isolated modes indicating whether playback is currently active. */
  private playingInterceptor: (() => boolean) | null = null;
  private denied = false;
  private unsupported = false;
  private permissionWatched = false;
  private _lastPieceAt: Record<string, number> = {};
  private _keyBound = false;
  private _padWas = new Map<string, boolean>();
  /** Scratch fields reused across zero-alloc multi-message MIDI packet parsing. */
  private _curMidiTimeStamp: number | null = null;
  private _curMidiTracing = false;
  private _curMidiPlaying = false;
  private clock: AudioClock;
  private judge: HitJudge;
  /** Optional native MIDI transport (e.g., Capacitor Android USB Host / MidiManager). Null on standard Web. */
  private nativeTransport: MidiTransport | null = null;

  private readonly _dispatchParsedMidiMessage = (status: number, d1: number, d2: number) => {
    const cmd = status & 0xf0;
    if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
      if (this._curMidiTracing) hitTrace.recordNonNoteOnMidi("noteOff", this._curMidiPlaying, status);
      return;
    }
    if (cmd !== 0x90) {
      if (this._curMidiTracing) {
        hitTrace.recordNonNoteOnMidi(
          cmd === 0xb0 && d1 === 4 ? "cc4" : "other",
          this._curMidiPlaying,
          status,
        );
      }
      return;
    }
    this._handleMidiNoteOn(
      status,
      d1,
      d2,
      this._curMidiTimeStamp,
      this._curMidiTracing,
      this._curMidiPlaying,
    );
  };

  constructor(
    clock: AudioClock,
    judge: HitJudge,
    options?: {
      /** Override native transport (for tests or future platform bridges). Pass `null` to force Web MIDI. */
      nativeTransport?: MidiTransport | null;
      /** Initial Android native mode when auto-creating `NativeMidiTransport`. */
      nativeMode?: NativeMidiMode;
    },
  ) {
    this.clock = clock;
    this.judge = judge;
    this.pads.load();
    this.bindings = new BindingStore(browserMidiStorage);
    if (!this.bindings.saved && this.pads.learned.length) this.bindings.replace(bookFromLegacy(this.pads.learned));

    if (options && "nativeTransport" in options) {
      this.nativeTransport = options.nativeTransport ?? null;
    } else if (isNativeMidiAvailable()) {
      this.nativeTransport = new NativeMidiTransport(
        {
          onBatch: (messages, packetBytes) => this.receiveMidiBatch(messages, packetBytes),
          onDevices: (devices, selectedId) => {
            this.selectedId = selectedId;
            const active = devices.find((d) => d.id === selectedId);
            this.presetId = active
              ? detectKitProfile({ name: active.name, manufacturer: active.manufacturer })
              : "generic";
            this.listeners.onDevices?.(devices, selectedId);
          },
          onStatus: (status, errorDetail) => {
            this.status = status;
            this.midiError = errorDetail ?? null;
            this.listeners.onStatus?.(status, this.midiError);
            this.listeners.onTransport?.(this.getMidiTransportId());
          },
          onMonitor: (text) => this.listeners.onMidiMonitor?.(text),
        },
        { initialMode: options?.nativeMode ?? "usb-raw" },
      );
    }
  }

  /** Active MIDI transport identifier (`"web-midi" | "android-usb-raw" | "android-midi-manager" | "ios-coremidi"`). */
  getMidiTransportId(): MidiTransportId {
    return this.nativeTransport ? this.nativeTransport.id : "web-midi";
  }

  /** True when using a native platform plugin instead of browser Web MIDI. */
  isNativeMidiActive(): boolean {
    return this.nativeTransport !== null;
  }

  /** Current native Android engine mode, or `null` when running on standard Web MIDI. */
  getNativeMidiMode(): NativeMidiMode | null {
    return this.nativeTransport?.getMode?.() ?? null;
  }

  /** Switch native Android MIDI mode (`"usb-raw"` vs `"midi-manager"`) at runtime, closing the previous mode cleanly. */
  async setNativeMidiMode(mode: NativeMidiMode): Promise<boolean> {
    if (!this.nativeTransport?.setMode) return false;
    this.crosstalk.reset();
    const ok = await this.nativeTransport.setMode(mode);
    this.syncNativeTransportSnapshot();
    this.listeners.onTransport?.(this.getMidiTransportId());
    return ok;
  }

  /** Pull fresh low-level native transport diagnostics (Kotlin AtomicLong counters). */
  async getNativeMidiStats(): Promise<MidiTransportStats | null> {
    if (!this.nativeTransport?.getStats) return null;
    return this.nativeTransport.getStats();
  }

  /** Synchronous cached copy of the last fetched native transport diagnostics. */
  getCachedNativeMidiStats(): MidiTransportStats | null {
    return this.nativeTransport?.getLastStats?.() ?? null;
  }

  /** Reset native Kotlin atomic diagnostics counters (called at the start of a new Trace recording). */
  async resetNativeMidiStats(): Promise<void> {
    if (!this.nativeTransport?.resetStats) return;
    await this.nativeTransport.resetStats();
  }

  /**
   * Process a batch of decoded MIDI messages delivered by any `MidiTransport`
   * (e.g., all simultaneous chord notes extracted from a single Android USB bulkTransfer).
   */
  receiveMidiBatch(messages: readonly MidiMessageItem[], packetBytes?: number) {
    const count = messages.length;
    if (count === 0) return;
    const tracing = hitTrace.isRecording();
    const isPlaying = tracing ? this.isActivelyPlaying() : false;

    for (let i = 0; i < count; i++) {
      const msg = messages[i];
      const status = msg.status;
      const d1 = msg.data1;
      const d2 = msg.data2;
      const cmd = status & 0xf0;
      if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
        if (tracing) hitTrace.recordNonNoteOnMidi("noteOff", isPlaying, status);
        continue;
      }
      if (cmd !== 0x90) {
        if (tracing) {
          hitTrace.recordNonNoteOnMidi(cmd === 0xb0 && d1 === 4 ? "cc4" : "other", isPlaying, status);
        }
        continue;
      }
      this._handleMidiNoteOn(status, d1, d2, msg.timestampMs, tracing, isPlaying);
    }

    if (tracing) {
      hitTrace.recordMidiPacketMeta(packetBytes ?? count * 3, count, isPlaying);
    }
  }

  private syncNativeTransportSnapshot() {
    if (!this.nativeTransport) return;
    this.status = this.nativeTransport.getStatus();
    this.midiError = this.nativeTransport.getError();
    this.selectedId = this.nativeTransport.getSelectedDeviceId();
    const active = this.nativeTransport.getActiveDeviceInfo();
    this.presetId = active
      ? detectKitProfile({ name: active.name, manufacturer: active.manufacturer })
      : "generic";
  }

  async init() {
    this._bindKeyboard();
    this._pollPads();
    if (!this.nativeTransport) {
      this._watchMidiPermission();
    }
    await this.initMidi();
  }

  /**
   * Request MIDI access: delegates to `NativeMidiTransport` inside the Capacitor Android shell,
   * or uses browser Web MIDI (`sysex: false` always) on Web with separate try/catch blocks
   * so port-attachment errors are never misreported as "Permissão MIDI negada".
   */
  async initMidi(force = false): Promise<boolean> {
    if (this.nativeTransport) {
      this.unsupported = false;
      this.denied = false;
      const ok = force ? await this.nativeTransport.reconnect() : await this.nativeTransport.init(false);
      this.syncNativeTransportSnapshot();
      this.listeners.onTransport?.(this.getMidiTransportId());
      return ok;
    }

    if (typeof navigator === "undefined" || typeof navigator.requestMIDIAccess !== "function") {
      this.unsupported = true;
      this.denied = false;
      this.midiError = null;
      this.status = "unsupported";
      this.listeners.onMidiMonitor?.(translate("web_midi_indisponivel_neste_navegador_o_teclado_segue_at"));
      this.listeners.onDevices?.([], "");
      this.listeners.onStatus?.(this.status, null);
      return false;
    }

    if (force && this.midiAccess) {
      this.detach();
      this.midiAccess.onstatechange = null;
      this.midiAccess = null;
    }

    this.unsupported = false;
    this.denied = false;
    this.midiError = null;

    let access: MIDIAccess;
    try {
      access = await navigator.requestMIDIAccess({ sysex: false });
    } catch (err) {
      const classified = classifyMidiInitError(err);
      this.midiAccess = null;
      this.denied = classified.status === "denied";
      this.midiError = classified.status === "error" ? classified.detail : null;
      this.status = classified.status;
      this.listeners.onMidiMonitor?.(
        classified.status === "denied"
          ? translate("permissao_midi_negada_pelo_navegador_libere_nas_configur")
          : translate("erro_ao_iniciar_midi_o_teclado_segue_ativo", { v0: classified.detail }),
      );
      this.listeners.onDevices?.([], "");
      this.listeners.onStatus?.(this.status, this.midiError);
      console.warn("[InputHub] requestMIDIAccess failed:", err);
      return false;
    }

    try {
      this.midiAccess = access;
      await this._attachInputs();
      return true;
    } catch (err) {
      const classified = classifyMidiInitError(err);
      this.denied = false;
      this.midiError = classified.detail;
      this.status = "error";
      this.listeners.onMidiMonitor?.(translate("erro_ao_anexar_portas_midi", { v0: classified.detail }));
      this.listeners.onDevices?.([], "");
      this.listeners.onStatus?.(this.status, this.midiError);
      console.warn("[InputHub] Failed to attach MIDI inputs:", err);
      return false;
    }
  }

  private async _attachInputs(): Promise<void> {
    if (!this.midiAccess) return;
    await this._populateDevices();
    this.midiAccess.onstatechange = () => {
      void this._populateDevices().catch((err) => {
        const classified = classifyMidiInitError(err);
        this.midiError = classified.detail;
        this.status = "error";
        this.listeners.onStatus?.(this.status, this.midiError);
        console.warn("[InputHub] onstatechange error:", err);
      });
    };
  }

  private _watchMidiPermission() {
    if (this.permissionWatched) return;
    if (typeof navigator === "undefined" || typeof navigator.permissions?.query !== "function") return;
    this.permissionWatched = true;
    void navigator.permissions
      .query({ name: "midi" as PermissionName })
      .then((permStatus) => {
        const onGrant = () => {
          if (permStatus.state === "granted" && (!this.midiAccess || this.status === "denied" || this.status === "error")) {
            void this.initMidi(true);
          }
        };
        permStatus.onchange = onGrant;
      })
      .catch(() => {
        /* Permissions API for "midi" is optional across browsers */
      });
  }

  setCrosstalkFilter(on: boolean) {
    this.crosstalk.setEnabled(on);
  }

  setDebounceMs(ms: number) {
    if (!Number.isFinite(ms)) return;
    this.debounceMs = Math.max(0, Math.min(120, Math.round(ms)));
  }

  setMinVelocity(velocity: number) {
    if (!Number.isFinite(velocity)) return;
    this.minVelocity = Math.max(0, Math.min(127, Math.round(velocity)));
  }

  setGhostMinVelocity(velocity: number) {
    if (!Number.isFinite(velocity)) return;
    this.ghostMinVelocity = Math.max(0, Math.min(127, Math.round(velocity)));
  }

  setMinVelocityByPiece(overrides?: Partial<Record<PieceId, number>>) {
    if (!overrides) {
      this.minVelocityByPiece = { ...DEFAULT_MIN_VELOCITY_BY_PIECE };
      return;
    }
    const next: Partial<Record<PieceId, number>> = {};
    for (const id of PIECE_ORDER) {
      const value = overrides[id];
      if (typeof value === "number" && Number.isFinite(value)) {
        next[id] = Math.max(0, Math.min(127, Math.round(value)));
      }
    }
    this.minVelocityByPiece = next;
  }

  setPreferredDeviceId(id: string) {
    this.preferredDeviceId = typeof id === "string" ? id.trim() : "";
  }

  async refreshDevices() {
    if (this.nativeTransport) {
      await this.nativeTransport.refreshDevices();
      this.syncNativeTransportSnapshot();
      return;
    }
    if (this.midiAccess && this.status !== "denied" && this.status !== "error") {
      try {
        await this._populateDevices();
      } catch (err) {
        const classified = classifyMidiInitError(err);
        this.midiError = classified.detail;
        this.status = "error";
        this.listeners.onStatus?.(this.status, this.midiError);
      }
      return;
    }
    await this.initMidi(true);
  }

  /** Redirect debounced MIDI/keyboard/gamepad hits to an isolated mode (e.g. Wait Mode). */
  setHitInterceptor(
    interceptor:
      | ((pieceId: PieceId, velocity: number, source: InputSource, callbackLagMs?: number) => void)
      | null,
    expectedPieceCheck?: ((pieceId: PieceId) => boolean) | null,
    isPlayingCheck?: (() => boolean) | null,
  ) {
    this.hitInterceptor = interceptor;
    this.expectedPieceInterceptor = interceptor ? (expectedPieceCheck ?? null) : null;
    this.playingInterceptor = interceptor ? (isPlayingCheck ?? null) : null;
  }

  private isActivelyPlaying(): boolean {
    if (this.hitInterceptor) {
      return this.playingInterceptor ? this.playingInterceptor() : true;
    }
    return this.clock.playing && !this.clock.paused;
  }

  private isPieceExpectedInWindow(pieceId: PieceId): boolean {
    if (this.hitInterceptor) {
      return this.expectedPieceInterceptor ? this.expectedPieceInterceptor(pieceId) : false;
    }
    return this.judge.hasExpectedUnhitInWindow(pieceId);
  }

  getHitInterceptor() {
    return this.hitInterceptor;
  }

  armLearn(piece: PieceId | null) {
    this.learnPiece = piece;
    this.listeners.onLearn?.(piece);
    this.listeners.onMidiMonitor?.(
      piece ? translate("bate_no_pad_pra_mapear", { v0: PIECES[piece].label }) : translate("mapeamento_em_espera"),
    );
  }

  resetPadMap() {
    this.bindings.reset();
    this.pads.reset();
    this.learnPiece = null;
    this.listeners.onLearn?.(null);
    this.listeners.onMap?.();
    this.listeners.onMidiMonitor?.(translate("mapeamento_restaurado"));
  }

  private isMidiInputReady(input: MIDIInput | null): boolean {
    if (!input || input.state !== "connected" || input.onmidimessage == null) return false;
    if (typeof input.connection === "string" && input.connection !== "open") return false;
    return true;
  }

  private refreshStatus() {
    if (this.unsupported) this.status = "unsupported";
    else if (this.denied) this.status = "denied";
    else if (this.midiError) this.status = "error";
    else if (this.isMidiInputReady(this.activeInput)) this.status = "connected";
    else if (this.midiAccess && [...this.midiAccess.inputs.values()].some((input) => input.state === "connected")) {
      this.status = "available";
    } else this.status = "disconnected";
    this.listeners.onStatus?.(this.status, this.midiError);
  }

  private async _populateDevices(): Promise<void> {
    const devices: MidiDevice[] = [];
    const connectedDevices: MidiDevice[] = [];
    const access = this.midiAccess;
    if (access) {
      for (const input of access.inputs.values()) {
        const device: MidiDevice = {
          id: input.id,
          name: input.name || input.id,
          manufacturer: input.manufacturer || "",
        };
        devices.push(device);
        if (input.state === "connected") connectedDevices.push(device);
      }
    }

    // Keep the currently attached input only if it is still present, connected, open, and listening.
    const currentInput = this.selectedId && access ? access.inputs.get(this.selectedId) : undefined;
    if (
      this.selectedId &&
      currentInput &&
      currentInput === this.activeInput &&
      this.isMidiInputReady(currentInput)
    ) {
      this.refreshStatus();
      this.listeners.onDevices?.(devices, this.selectedId);
      return;
    }

    // Never keep a stale selectedId when the listener/port is not actually open and attached.
    this.detach();
    this.selectedId = "";

    if (connectedDevices.length > 0) {
      const preferred = this.preferredDeviceId
        ? connectedDevices.find((device) => device.id === this.preferredDeviceId)
        : undefined;
      const autoTarget = preferred ?? connectedDevices[0];
      await this.selectDevice(autoTarget.id);
      return;
    }

    this.refreshStatus();
    this.listeners.onDevices?.(devices, "");
  }

  async selectDevice(id: string): Promise<boolean> {
    if (this.nativeTransport) {
      const ok = await this.nativeTransport.selectDevice(id);
      this.syncNativeTransportSnapshot();
      return ok;
    }
    const gen = ++this.selectGen;
    this.detach();
    this.selectedId = "";

    if (!id || !this.midiAccess) {
      this.refreshStatus();
      this.listeners.onDevices?.(this.deviceList(), "");
      return false;
    }
    const input = this.midiAccess.inputs.get(id);
    if (!input || input.state !== "connected") {
      this.refreshStatus();
      this.listeners.onDevices?.(this.deviceList(), "");
      return false;
    }

    if (typeof input.open === "function") {
      try {
        await input.open();
      } catch (err) {
        if (gen !== this.selectGen) return false;
        const classified = classifyMidiInitError(err);
        this.midiError = classified.detail;
        this.refreshStatus();
        this.listeners.onMidiMonitor?.(translate("erro_ao_abrir_porta_midi", { v0: classified.detail }));
        this.listeners.onDevices?.(this.deviceList(), "");
        console.warn("[InputHub] input.open() failed:", err);
        return false;
      }
      if (gen !== this.selectGen) return false;
      if (input.state !== "connected" || (typeof input.connection === "string" && input.connection !== "open")) {
        this.refreshStatus();
        this.listeners.onDevices?.(this.deviceList(), "");
        return false;
      }
    }

    if (gen !== this.selectGen) return false;
    input.onmidimessage = (event) => this._onMidi(event);
    if (!this.isMidiInputReady(input)) {
      input.onmidimessage = null;
      this.refreshStatus();
      this.listeners.onDevices?.(this.deviceList(), "");
      return false;
    }

    this.activeInput = input;
    this.selectedId = id;
    this.midiError = null;
    this.presetId = detectKitProfile({ name: input.name, manufacturer: input.manufacturer });
    this.refreshStatus();
    this.listeners.onMidiMonitor?.(translate("conectado_2", { v0: input.name || "MIDI" }));
    this.listeners.onDevices?.(this.deviceList(), id);
    return true;
  }

  private deviceList(): MidiDevice[] {
    const devices: MidiDevice[] = [];
    if (!this.midiAccess) return devices;
    for (const input of this.midiAccess.inputs.values()) {
      devices.push({ id: input.id, name: input.name || input.id, manufacturer: input.manufacturer || "" });
    }
    return devices;
  }

  private detach() {
    if (this.activeInput) this.activeInput.onmidimessage = null;
    this.activeInput = null;
    this.presetId = "generic";
    this.crosstalk.reset();
  }

  private _onMidi(event: MIDIMessageEvent) {
    const data = event.data;
    const tracing = hitTrace.isRecording();
    if (!data || data.length === 0) {
      if (tracing) hitTrace.recordNonNoteOnMidi("other", this.isActivelyPlaying());
      return;
    }

    const len = data.length;
    if (!tracing) {
      const b0 = data[0];
      // Zero-alloc fast-path: ignore single-byte System Real-Time (0xF8 MIDI Clock, 0xFE Active Sensing, etc.)
      // before reading performance.now(), event.timeStamp, or touching any object.
      if (b0 >= 0xf8 && len === 1) {
        return;
      }
      // Zero-alloc fast-path for standard single 3-byte Channel Voice packets (NoteOff / NoteOn / CC).
      if (len === 3 && b0 < 0xf8) {
        const cmd0 = b0 & 0xf0;
        if (cmd0 === 0x80 || (cmd0 === 0x90 && data[2] === 0)) return;
        if (cmd0 === 0x90) {
          const rawTimeStamp =
            typeof event.timeStamp === "number" && Number.isFinite(event.timeStamp)
              ? event.timeStamp
              : null;
          this._handleMidiNoteOn(b0, data[1], data[2], rawTimeStamp, false, false);
        }
        return;
      }
    }

    const isPlaying = tracing ? this.isActivelyPlaying() : false;
    const rawTimeStamp =
      typeof event.timeStamp === "number" && Number.isFinite(event.timeStamp)
        ? event.timeStamp
        : null;

    this._curMidiTimeStamp = rawTimeStamp;
    this._curMidiTracing = tracing;
    this._curMidiPlaying = isPlaying;

    const messageCount = forEachMidiMessage(data, this._dispatchParsedMidiMessage);

    if (tracing) {
      hitTrace.recordMidiPacketMeta(len, messageCount, isPlaying);
    }
  }

  private _handleMidiNoteOn(
    status: number,
    note: number,
    velocity: number,
    rawTimeStamp: number | null,
    tracing: boolean,
    isPlaying: boolean,
  ) {
    if (this.learnPiece) {
      this.capture(this.learnPiece, { kind: "midi", note });
      return;
    }

    const piece = this.bindings.pieceFor({ kind: "midi", note });
    const label = piece ? PIECES[piece].label : translate("sem_peca");
    const now = this.nowMs();
    const channel = status & 0x0f;
    const rawLagMs =
      rawTimeStamp != null && Math.abs(now - rawTimeStamp) < 60_000 ? now - rawTimeStamp : null;
    const callbackLagMs = rawLagMs != null ? Math.round(rawLagMs * 100) / 100 : null;
    const lagCompMs = sanitizeCallbackLagMs(rawLagMs);
    const audioSec = tracing && this.clock.ctx ? this.clock.effectiveNow() - lagCompMs / 1000 : null;
    const effectiveBeat = tracing && this.clock.playing ? this.clock.effectiveBeat() : null;

    const effectiveMinVel = effectiveMinVelocityForPiece(
      piece,
      this.minVelocity,
      this.minVelocityByPiece,
    );
    if (shouldDropBelowGhostFloor(velocity, this.ghostMinVelocity, effectiveMinVel)) {
      const ghostFloor = Math.min(this.ghostMinVelocity, effectiveMinVel);
      const reasonText = translate("vel", { effectiveMinVel: ghostFloor });
      if (tracing) {
        hitTrace.recordInput({
          wallMs: now,
          midiEventTimeStamp: rawTimeStamp,
          callbackLagMs,
          audioSec,
          effectiveBeat,
          source: "midi",
          rawStatus: status,
          rawNote: note,
          velocity,
          channel,
          mappedPiece: piece,
          stageBlocked: "minVelocity",
          filterDetail: { minVelocity: effectiveMinVel },
          isPlaying,
        });
      }
      this.listeners.onMidiEvent?.({
        rawNote: note,
        piece,
        pieceLabel: label,
        velocity,
        ignoredReason: reasonText,
        timestamp: now,
      });
      if (!this.clock.playing || this.clock.paused) {
        this.listeners.onMidiMonitor?.(translate("nota_vel_ignorado", { note, velocity, label, reasonText }));
      }
      return;
    }

    let crosstalkBypassed = false;
    let bypassedDetail = null;
    if (piece) {
      const evalRes = this.crosstalk.evaluateDetailed(piece, velocity, now, (p) => {
        // Weak strikes may hit an expected ghost, but spill from another pad stays blocked.
        if (velocity < effectiveMinVel) return false;
        return this.isPieceExpectedInWindow(p);
      });
      if (evalRes.reason) {
        const tag = evalRes.reason === "hihat_pedal" ? "pedal" : "crosstalk";
        if (tracing) {
          hitTrace.recordInput({
            wallMs: now,
            midiEventTimeStamp: rawTimeStamp,
            callbackLagMs,
            audioSec,
            effectiveBeat,
            source: "midi",
            rawStatus: status,
            rawNote: note,
            velocity,
            channel,
            mappedPiece: piece,
            stageBlocked: "crosstalk",
            filterDetail: evalRes.detail,
            isPlaying,
          });
        }
        this.listeners.onMidiEvent?.({
          rawNote: note,
          piece,
          pieceLabel: label,
          velocity,
          ignoredReason: tag,
          timestamp: now,
        });
        if (!this.clock.playing || this.clock.paused) {
          this.listeners.onMidiMonitor?.(translate("nota_vel_ignorado_2", { note, velocity, label, tag }));
        }
        return;
      }
      if (evalRes.bypassedForExpectedNote) {
        crosstalkBypassed = true;
        bypassedDetail = evalRes.detail;
      }
    }

    this.noteKind("midi");
    if (this.listeners.onMidiEvent) {
      this.listeners.onMidiEvent({
        rawNote: note,
        piece,
        pieceLabel: label,
        velocity,
        ignoredReason: null,
        timestamp: now,
      });
    }
    if (this.listeners.onMidiMonitor || this.listeners.onHit) {
      const text = translate("nota_vel", { note, velocity, label });
      this.listeners.onMidiMonitor?.(text);
      this.listeners.onHit?.(text);
    }
    if (!piece) {
      if (tracing) {
        hitTrace.recordInput({
          wallMs: now,
          midiEventTimeStamp: rawTimeStamp,
          callbackLagMs,
          audioSec,
          effectiveBeat,
          source: "midi",
          rawStatus: status,
          rawNote: note,
          velocity,
          channel,
          mappedPiece: null,
          stageBlocked: "unmapped",
          isPlaying,
        });
      }
      return;
    }
    if (tracing) {
      hitTrace.recordInput({
        wallMs: now,
        midiEventTimeStamp: rawTimeStamp,
        callbackLagMs,
        audioSec,
        effectiveBeat,
        source: "midi",
        rawStatus: status,
        rawNote: note,
        velocity,
        channel,
        mappedPiece: piece,
        stageBlocked: null,
        filterDetail: bypassedDetail,
        crosstalkBypassed,
        isPlaying,
      });
    }
    this.emit(piece, velocity, "midi", true, lagCompMs);
  }

  private _bindKeyboard() {
    if (this._keyBound || typeof window === "undefined") return;
    this._keyBound = true;
    window.addEventListener("keydown", (event) => {
      if (event.repeat) return;
      const tag = (event.target as HTMLElement | null)?.tagName || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.code === "Escape" || event.code === "Tab") return;
      if (this.learnPiece) {
        event.preventDefault();
        this.capture(this.learnPiece, { kind: "keyboard", code: event.code });
        return;
      }
      const piece = this.bindings.pieceFor({ kind: "keyboard", code: event.code });
      if (!piece) return;
      event.preventDefault();
      this.noteKind("keyboard");
      this.emit(piece, 110, "keyboard");
    });
  }

  private _pollPads() {
    if (typeof requestAnimationFrame === "undefined") return;
    const tick = () => {
      requestAnimationFrame(tick);
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      for (const pad of pads) {
        if (!pad) continue;
        pad.buttons.forEach((button, index) => {
          const key = `${pad.index}:${index}`;
          const was = this._padWas.get(key) ?? false;
          this._padWas.set(key, button.pressed);
          if (!button.pressed || was) return;
          if (this.learnPiece) {
            this.capture(this.learnPiece, { kind: "gamepad", button: index });
            return;
          }
          const piece = this.bindings.pieceFor({ kind: "gamepad", button: index });
          if (!piece) return;
          this.noteKind("gamepad");
          this.emit(piece, 110, "gamepad");
        });
      }
    };
    requestAnimationFrame(tick);
  }

  private capture(piece: PieceId, binding: Binding) {
    this.bindings.add(piece, binding);
    this.learnPiece = null;
    this.noteKind(binding.kind);
    this.listeners.onLearn?.(null);
    this.listeners.onMap?.();
    this.listeners.onMidiMonitor?.(translate("mapeado", { v0: PIECES[piece].label }));
  }

  private noteKind(kind: InputKind) {
    if (this.lastKind === kind) return;
    this.lastKind = kind;
    this.listeners.onKind?.(kind);
  }

  /**
   * Single monotonic clock strictly for input hygiene (per-piece debounce and crosstalk window).
   * Never mixes `performance.now()` with `AudioContext.currentTime`, which previously caused
   * hits before AudioContext creation to block pads for tens of seconds after Play started.
   */
  private nowMs(): number {
    return typeof performance !== "undefined" ? performance.now() : Date.now();
  }

  emit(
    pieceId: PieceId,
    velocity: number,
    source: InputSource = "pointer",
    alreadyTraced = false,
    callbackLagMs = 0,
  ) {
    const now = this.nowMs();
    const tracing = hitTrace.isRecording();
    if (tracing && !alreadyTraced) {
      hitTrace.recordInput({
        wallMs: now,
        audioSec: this.clock.ctx ? this.clock.effectiveNow() : null,
        effectiveBeat: this.clock.playing ? this.clock.effectiveBeat() : null,
        source,
        velocity,
        mappedPiece: pieceId,
        stageBlocked: null,
        isPlaying: this.isActivelyPlaying(),
      });
    }
    const last = this._lastPieceAt[pieceId] ?? -Infinity;
    const elapsed = now - last;
    if (elapsed >= 0 && elapsed < this.debounceMs) {
      if (tracing) {
        hitTrace.markActiveInputBlocked("debounce", {
          dtMs: Math.round(elapsed * 10) / 10,
          debounceMs: this.debounceMs,
        });
      }
      return;
    }
    // Weak hits between the ghost floor and the normal floor must not arm retrigger debounce.
    const debounceFloor = effectiveMinVelocityForPiece(pieceId, this.minVelocity, this.minVelocityByPiece);
    if (velocity >= debounceFloor) this._lastPieceAt[pieceId] = now;
    if (this.hitInterceptor) {
      this.hitInterceptor(pieceId, velocity, source, callbackLagMs);
      return;
    }
    this.listeners.onPiece?.(pieceId);
    this.judge.registerInput(pieceId, velocity, source, callbackLagMs);
  }
}
