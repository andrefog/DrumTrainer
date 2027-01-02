import { translate } from "../i18n/runtime";
import type { InputSource } from "../input/hitAudio";
import type { MidiTransportId, MidiTransportStats } from "../input/midiTransport";
import type { PieceId } from "../types/score";

export const DEFAULT_TRACE_CAPACITY = 2500;
const RAW_LOOKBACK_CAPACITY = 160;
export const MISSED_NEARBY_WINDOW_MS = 250;

export type TraceMode = "play" | "learn" | "train";

export type TraceBlockStage =
  | null
  | "minVelocity"
  | "crosstalk"
  | "debounce"
  | "unmapped"
  | "disabledPiece";

export type TraceVerdict = "perfect" | "good" | "bad" | "miss" | "no_match" | null;

export type TraceNonNoteOnKind = "cc4" | "noteOff" | "other";

export type TraceFilterDetail = {
  strongPiece?: PieceId;
  strongVel?: number;
  dtMs?: number;
  ratio?: number;
  debounceMs?: number;
  minVelocity?: number;
  sinceHatMs?: number;
  pedalMinVel?: number;
  crosstalkReason?: "crosstalk" | "hihat_pedal";
};

export type TraceContextInfo = {
  songTitle: string;
  bpm: number;
  mode: TraceMode;
  outputLatencyMs: number;
  crosstalkEnabled: boolean;
  minVelocity: number;
  debounceMs: number;
  isPlaying?: boolean;
  midiTransport?: MidiTransportId;
};

export type HitTraceNativeStatsBridge = {
  getCachedStats: () => MidiTransportStats | null;
  refreshStats: () => Promise<MidiTransportStats | null>;
  resetStats: () => Promise<void>;
};

export type TraceNearbyRawInput = {
  seq: number;
  wallMs: number;
  dtFromNoteMs: number;
  midiEventTimeStamp: number | null;
  callbackLagMs: number | null;
  source: InputSource;
  rawStatus: number | null;
  rawNote: number | null;
  velocity: number;
  channel: number | null;
  mappedPiece: PieceId | null;
  stageBlocked: TraceBlockStage;
  filterDetail: TraceFilterDetail | null;
};

export type TraceInputEvent = {
  type: "INPUT";
  seq: number;
  wallMs: number;
  midiEventTimeStamp: number | null;
  callbackLagMs: number | null;
  audioSec: number | null;
  effectiveBeat: number | null;
  songTitle: string;
  mode: TraceMode;
  outputLatencyMs: number;
  source: InputSource;
  rawStatus: number | null;
  rawNote: number | null;
  velocity: number;
  channel: number | null;
  mappedPiece: PieceId | null;
  stageBlocked: TraceBlockStage;
  filterDetail: TraceFilterDetail | null;
  crosstalkBypassed: boolean;
  verdict: TraceVerdict;
  deltaMs: number | null;
  matchedNoteId: number | string | null;
  expectedAtBeat: PieceId[];
  rejectReason: string | null;
};

export type TraceNoteMissedEvent = {
  type: "NOTE_MISSED";
  seq: number;
  wallMs: number;
  audioSec: number | null;
  effectiveBeat: number | null;
  songTitle: string;
  mode: TraceMode;
  outputLatencyMs: number;
  noteId: number | string;
  piece: PieceId;
  beat: number;
  expectedChordPieces: PieceId[];
  nearbyRawInputs: TraceNearbyRawInput[];
};

export type HitTraceEvent = TraceInputEvent | TraceNoteMissedEvent;

export type PieceTraceStats = {
  inputs: number;
  blockedMinVelocity: number;
  blockedDebounce: number;
  blockedCrosstalk: number;
  blockedDisabledPiece: number;
  perfect: number;
  good: number;
  bad: number;
  noMatch: number;
  notesMissed: number;
  medianDeltaMs: number | null;
  meanDeltaMs: number | null;
};

export type HitTraceCounters = {
  totalInputs: number;
  passedInputs: number;
  blockedMinVelocity: number;
  blockedCrosstalk: number;
  blockedDebounce: number;
  blockedUnmapped: number;
  blockedDisabledPiece: number;
  crosstalkBypassed: number;
  verdictPerfect: number;
  verdictGood: number;
  verdictBad: number;
  verdictMiss: number;
  verdictNoMatch: number;
  notesMissed: number;
  cc4Count: number;
  noteOffCount: number;
  otherMidiCount: number;
  otherMidiByStatus: Record<string, number>;
  multiMessagePackets: number;
  maxPacketBytes: number;
  skippedNotPlaying: number;
};

export type HitTraceSnapshot = {
  enabled: boolean;
  recording: boolean;
  recordOnlyWhilePlaying: boolean;
  eventCount: number;
  droppedCount: number;
  capacity: number;
  counters: HitTraceCounters;
  startedAtIso: string | null;
};

type RawInputRecord = {
  seq: number;
  wallMs: number;
  midiEventTimeStamp: number | null;
  callbackLagMs: number | null;
  source: InputSource;
  rawStatus: number | null;
  rawNote: number | null;
  velocity: number;
  channel: number | null;
  mappedPiece: PieceId | null;
  stageBlocked: TraceBlockStage;
  filterDetail: TraceFilterDetail | null;
};

const DEFAULT_CONTEXT: TraceContextInfo = {
  songTitle: "",
  bpm: 120,
  mode: "play",
  outputLatencyMs: 0,
  crosstalkEnabled: true,
  minVelocity: 4,
  debounceMs: 25,
  midiTransport: "web-midi",
};

/** Precomputed hex labels (`"0x00"`..`"0xff"`) so export/summary never formats hex in hot paths. */
const HEX_STATUS_LABELS: readonly string[] = Array.from(
  { length: 256 },
  (_, code) => `0x${code.toString(16).padStart(2, "0")}`,
);

function emptyCounters(): HitTraceCounters {
  return {
    totalInputs: 0,
    passedInputs: 0,
    blockedMinVelocity: 0,
    blockedCrosstalk: 0,
    blockedDebounce: 0,
    blockedUnmapped: 0,
    blockedDisabledPiece: 0,
    crosstalkBypassed: 0,
    verdictPerfect: 0,
    verdictGood: 0,
    verdictBad: 0,
    verdictMiss: 0,
    verdictNoMatch: 0,
    notesMissed: 0,
    cc4Count: 0,
    noteOffCount: 0,
    otherMidiCount: 0,
    otherMidiByStatus: {},
    multiMessagePackets: 0,
    maxPacketBytes: 0,
    skippedNotPlaying: 0,
  };
}

function emptyPieceStats(): PieceTraceStats {
  return {
    inputs: 0,
    blockedMinVelocity: 0,
    blockedDebounce: 0,
    blockedCrosstalk: 0,
    blockedDisabledPiece: 0,
    perfect: 0,
    good: 0,
    bad: 0,
    noMatch: 0,
    notesMissed: 0,
    medianDeltaMs: null,
    meanDeltaMs: null,
  };
}

/**
 * Lightweight in-memory ring-buffer trace recorder for MIDI -> Filter -> Judgment diagnostics.
 * Near-zero overhead when stopped (single boolean check), safe inside 60fps/MIDI hot paths.
 */
export class HitTraceRecorder {
  private readonly capacity: number;
  private buffer: (HitTraceEvent | undefined)[];
  private writeIdx = 0;
  private count = 0;
  private dropped = 0;
  private seq = 0;
  private enabled = false;
  private recording = false;
  private recordOnlyWhilePlaying = true;
  private startedAtIso: string | null = null;
  private counters: HitTraceCounters = emptyCounters();
  /** Flat zero-allocation status histogram for `otherMidiCount` (indexed by byte 0..255). */
  private otherMidiByStatusCode = new Uint32Array(256);
  private rawHistory: RawInputRecord[] = [];
  private activeInputEvent: TraceInputEvent | null = null;
  private contextProvider: (() => Partial<TraceContextInfo>) | null = null;
  private nativeStatsBridge: HitTraceNativeStatsBridge | null = null;
  private listeners = new Set<() => void>();
  private snapshotCache: HitTraceSnapshot;
  private snapshotDirty = false;
  private notifyRaf = 0;
  private notifyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(capacity = DEFAULT_TRACE_CAPACITY) {
    this.capacity = Math.max(16, Math.floor(capacity));
    this.buffer = new Array<HitTraceEvent | undefined>(this.capacity);
    this.snapshotCache = this.buildSnapshot();
  }

  setContextProvider(provider: (() => Partial<TraceContextInfo>) | null) {
    this.contextProvider = provider;
  }

  setNativeStatsBridge(bridge: HitTraceNativeStatsBridge | null) {
    this.nativeStatsBridge = bridge;
  }

  /** Pull fresh native transport counters before exporting JSON or summary text. */
  async refreshNativeStats(): Promise<MidiTransportStats | null> {
    if (!this.nativeStatsBridge) return null;
    try {
      return await this.nativeStatsBridge.refreshStats();
    } catch {
      return this.nativeStatsBridge.getCachedStats();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(on: boolean) {
    const next = Boolean(on);
    if (this.enabled === next && (next || !this.recording)) return;
    this.enabled = next;
    if (!next) {
      this.recording = false;
      this.activeInputEvent = null;
    }
    this.notify();
  }

  isRecordOnlyWhilePlaying(): boolean {
    return this.recordOnlyWhilePlaying;
  }

  setRecordOnlyWhilePlaying(on: boolean) {
    const next = Boolean(on);
    if (this.recordOnlyWhilePlaying === next) return;
    this.recordOnlyWhilePlaying = next;
    this.notify();
  }

  isRecording(): boolean {
    return this.recording;
  }

  start() {
    if (this.recording && this.enabled) return;
    this.enabled = true;
    this.recording = true;
    this.startedAtIso = new Date().toISOString();
    if (this.nativeStatsBridge) {
      void this.nativeStatsBridge.resetStats();
    }
    this.notify();
  }

  stop() {
    if (!this.recording) return;
    this.recording = false;
    this.activeInputEvent = null;
    this.notify();
  }

  toggle() {
    if (this.recording) this.stop();
    else this.start();
  }

  clear() {
    this.buffer = new Array<HitTraceEvent | undefined>(this.capacity);
    this.writeIdx = 0;
    this.count = 0;
    this.dropped = 0;
    this.seq = 0;
    this.counters = emptyCounters();
    this.otherMidiByStatusCode.fill(0);
    this.rawHistory = [];
    this.activeInputEvent = null;
    this.startedAtIso = this.recording ? new Date().toISOString() : null;
    this.notify();
  }

  /**
   * Clear transient per-attempt state (in-flight input and short raw lookback window)
   * on song reset / auto-restart without losing previously captured trace events.
   */
  resetTransientState() {
    this.activeInputEvent = null;
    this.rawHistory = [];
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): HitTraceSnapshot => {
    if (this.snapshotDirty) {
      this.snapshotCache = this.buildSnapshot();
      this.snapshotDirty = false;
    }
    return this.snapshotCache;
  };

  /**
   * Count non-NoteOn MIDI traffic (hi-hat pedal CC4, NoteOff, Active Sensing, Clock, Aftertouch)
   * without allocating strings/objects or triggering UI re-renders on high-frequency streams.
   */
  recordNonNoteOnMidi(kind: TraceNonNoteOnKind, isPlaying?: boolean, statusByte?: number) {
    if (!this.recording) return;
    const playing = isPlaying ?? this.readContext().isPlaying ?? true;
    if (this.recordOnlyWhilePlaying && !playing) return;
    if (kind === "cc4") this.counters.cc4Count += 1;
    else if (kind === "noteOff") this.counters.noteOffCount += 1;
    else {
      this.counters.otherMidiCount += 1;
      if (statusByte !== undefined) {
        this.otherMidiByStatusCode[statusByte & 0xff] += 1;
      }
    }
  }

  /**
   * Track packet size and multi-message packet frequency (zero allocations).
   * Only notifies subscribers on rare multi-message packets, never on 1-byte real-time streams.
   */
  recordMidiPacketMeta(byteLength: number, messageCount: number, isPlaying?: boolean) {
    if (!this.recording) return;
    const playing = isPlaying ?? this.readContext().isPlaying ?? true;
    if (this.recordOnlyWhilePlaying && !playing) return;
    if (byteLength > this.counters.maxPacketBytes) {
      this.counters.maxPacketBytes = byteLength;
    }
    if (byteLength > 3 || messageCount > 1) {
      this.counters.multiMessagePackets += 1;
      this.scheduleNotify();
    }
  }

  /** Begin recording a raw input event (MIDI, keyboard, gamepad, or pointer). */
  recordInput(input: {
    wallMs?: number;
    midiEventTimeStamp?: number | null;
    callbackLagMs?: number | null;
    audioSec?: number | null;
    effectiveBeat?: number | null;
    source: InputSource;
    rawStatus?: number | null;
    rawNote?: number | null;
    velocity: number;
    channel?: number | null;
    mappedPiece: PieceId | null;
    stageBlocked: TraceBlockStage;
    filterDetail?: TraceFilterDetail | null;
    crosstalkBypassed?: boolean;
    isPlaying?: boolean;
  }): TraceInputEvent | null {
    if (!this.recording) return null;
    const ctx = this.readContext();
    const playing = input.isPlaying ?? ctx.isPlaying ?? true;
    if (this.recordOnlyWhilePlaying && !playing) {
      this.counters.skippedNotPlaying += 1;
      this.activeInputEvent = null;
      this.scheduleNotify();
      return null;
    }

    const wallMs = round2(input.wallMs ?? nowWallMs());
    const midiEventTimeStamp =
      input.midiEventTimeStamp != null && Number.isFinite(input.midiEventTimeStamp)
        ? round2(input.midiEventTimeStamp)
        : null;
    const callbackLagMs =
      input.callbackLagMs != null && Number.isFinite(input.callbackLagMs)
        ? round2(input.callbackLagMs)
        : null;
    const seq = ++this.seq;
    const event: TraceInputEvent = {
      type: "INPUT",
      seq,
      wallMs,
      midiEventTimeStamp,
      callbackLagMs,
      audioSec: input.audioSec != null && Number.isFinite(input.audioSec) ? round3(input.audioSec) : null,
      effectiveBeat:
        input.effectiveBeat != null && Number.isFinite(input.effectiveBeat)
          ? round3(input.effectiveBeat)
          : null,
      songTitle: ctx.songTitle,
      mode: ctx.mode,
      outputLatencyMs: ctx.outputLatencyMs,
      source: input.source,
      rawStatus: input.rawStatus ?? null,
      rawNote: input.rawNote ?? null,
      velocity: input.velocity,
      channel: input.channel ?? null,
      mappedPiece: input.mappedPiece,
      stageBlocked: input.stageBlocked,
      filterDetail: input.filterDetail ?? null,
      crosstalkBypassed: Boolean(input.crosstalkBypassed),
      verdict: null,
      deltaMs: null,
      matchedNoteId: null,
      expectedAtBeat: [],
      rejectReason: null,
    };

    this.counters.totalInputs += 1;
    if (event.crosstalkBypassed) this.counters.crosstalkBypassed += 1;
    if (event.stageBlocked === null) {
      this.counters.passedInputs += 1;
    } else {
      this.incrementBlockCounter(event.stageBlocked);
    }

    this.pushRawHistory({
      seq,
      wallMs,
      midiEventTimeStamp,
      callbackLagMs,
      source: event.source,
      rawStatus: event.rawStatus,
      rawNote: event.rawNote,
      velocity: event.velocity,
      channel: event.channel,
      mappedPiece: event.mappedPiece,
      stageBlocked: event.stageBlocked,
      filterDetail: event.filterDetail,
    });

    this.pushEvent(event);
    this.activeInputEvent = event.stageBlocked === null ? event : null;
    this.scheduleNotify();
    return event;
  }

  /**
   * Update the currently in-flight input event when a downstream stage blocks it
   * (e.g. `debounce` in `InputHub.emit` or `disabledPiece` in `HitJudge.registerInput`).
   */
  markActiveInputBlocked(stage: Exclude<TraceBlockStage, null>, detail?: TraceFilterDetail | null) {
    if (!this.recording || !this.activeInputEvent) return;
    const ev = this.activeInputEvent;
    if (ev.stageBlocked === null) {
      this.counters.passedInputs = Math.max(0, this.counters.passedInputs - 1);
      this.incrementBlockCounter(stage);
    }
    ev.stageBlocked = stage;
    if (detail) ev.filterDetail = detail;
    const raw = this.rawHistory[this.rawHistory.length - 1];
    if (raw && raw.seq === ev.seq) {
      raw.stageBlocked = stage;
      if (detail) raw.filterDetail = detail;
    }
    this.activeInputEvent = null;
    this.scheduleNotify();
  }

  /**
   * Attach judgment results from `HitJudge` or `WaitModeEngine` onto the current in-flight input.
   * If a direct input bypassed `InputHub._onMidi` (e.g. test/touch pad), creates an INPUT entry cleanly.
   */
  annotateJudgment(input: {
    piece: PieceId;
    velocity?: number;
    source?: InputSource;
    audioSec?: number | null;
    effectiveBeat?: number | null;
    verdict: TraceVerdict;
    deltaMs?: number | null;
    matchedNoteId?: number | string | null;
    expectedAtBeat?: readonly PieceId[];
    rejectReason?: string | null;
    isPlaying?: boolean;
  }) {
    if (!this.recording) return;
    if (
      this.recordOnlyWhilePlaying &&
      (input.isPlaying === false ||
        input.rejectReason === "not_playing" ||
        input.rejectReason === "paused")
    ) {
      this.activeInputEvent = null;
      return;
    }

    let ev = this.activeInputEvent;
    if (!ev || ev.mappedPiece !== input.piece) {
      ev = this.recordInput({
        source: input.source ?? "pointer",
        velocity: input.velocity ?? 100,
        mappedPiece: input.piece,
        stageBlocked: null,
        audioSec: input.audioSec,
        effectiveBeat: input.effectiveBeat,
        isPlaying: input.isPlaying,
      });
      if (!ev) return;
    }
    if (input.audioSec != null && Number.isFinite(input.audioSec)) ev.audioSec = round3(input.audioSec);
    if (input.effectiveBeat != null && Number.isFinite(input.effectiveBeat)) {
      ev.effectiveBeat = round3(input.effectiveBeat);
    }
    ev.verdict = input.verdict;
    ev.deltaMs = input.deltaMs != null && Number.isFinite(input.deltaMs) ? Math.round(input.deltaMs) : null;
    ev.matchedNoteId = input.matchedNoteId ?? null;
    ev.expectedAtBeat = input.expectedAtBeat ? [...input.expectedAtBeat] : [];
    ev.rejectReason = input.rejectReason ?? null;

    switch (input.verdict) {
      case "perfect":
        this.counters.verdictPerfect += 1;
        break;
      case "good":
        this.counters.verdictGood += 1;
        break;
      case "bad":
        this.counters.verdictBad += 1;
        break;
      case "miss":
        this.counters.verdictMiss += 1;
        break;
      case "no_match":
        this.counters.verdictNoMatch += 1;
        break;
    }
    this.activeInputEvent = null;
    this.scheduleNotify();
  }

  /**
   * Record an expired chart note as `NOTE_MISSED`, automatically attaching all raw inputs
   * received within `±250 ms` of the note's expected timestamp (`noteExpectedWallMs`).
   */
  recordNoteMissed(input: {
    wallMs?: number;
    /** Estimated wall-clock ms when the note crossed the hit line (`wallNow - lateMs`). */
    noteExpectedWallMs?: number;
    audioSec?: number | null;
    effectiveBeat?: number | null;
    noteId: number | string;
    piece: PieceId;
    beat: number;
    expectedChordPieces: readonly PieceId[];
  }): TraceNoteMissedEvent | null {
    if (!this.recording) return null;
    const ctx = this.readContext();
    const wallMs = round2(input.wallMs ?? nowWallMs());
    const anchorWallMs = input.noteExpectedWallMs ?? wallMs;
    const nearbyRawInputs: TraceNearbyRawInput[] = [];

    for (const raw of this.rawHistory) {
      const dt = raw.wallMs - anchorWallMs;
      if (Math.abs(dt) <= MISSED_NEARBY_WINDOW_MS) {
        nearbyRawInputs.push({
          seq: raw.seq,
          wallMs: raw.wallMs,
          dtFromNoteMs: Math.round(dt),
          midiEventTimeStamp: raw.midiEventTimeStamp,
          callbackLagMs: raw.callbackLagMs,
          source: raw.source,
          rawStatus: raw.rawStatus,
          rawNote: raw.rawNote,
          velocity: raw.velocity,
          channel: raw.channel,
          mappedPiece: raw.mappedPiece,
          stageBlocked: raw.stageBlocked,
          filterDetail: raw.filterDetail,
        });
      }
    }

    const event: TraceNoteMissedEvent = {
      type: "NOTE_MISSED",
      seq: ++this.seq,
      wallMs,
      audioSec: input.audioSec != null && Number.isFinite(input.audioSec) ? round3(input.audioSec) : null,
      effectiveBeat:
        input.effectiveBeat != null && Number.isFinite(input.effectiveBeat)
          ? round3(input.effectiveBeat)
          : null,
      songTitle: ctx.songTitle,
      mode: ctx.mode,
      outputLatencyMs: ctx.outputLatencyMs,
      noteId: input.noteId,
      piece: input.piece,
      beat: round3(input.beat),
      expectedChordPieces: [...input.expectedChordPieces],
      nearbyRawInputs,
    };

    this.counters.notesMissed += 1;
    this.pushEvent(event);
    this.scheduleNotify();
    return event;
  }

  /** Ordered list of all events currently retained in the ring buffer (oldest -> newest). */
  getEvents(): HitTraceEvent[] {
    if (this.count === 0) return [];
    const out: HitTraceEvent[] = [];
    const start = this.count < this.capacity ? 0 : this.writeIdx;
    for (let i = 0; i < this.count; i++) {
      const ev = this.buffer[(start + i) % this.capacity];
      if (ev) out.push(ev);
    }
    return out;
  }

  /** Aggregate per-piece diagnostics from the retained trace events. */
  computeByPieceStats(events: readonly HitTraceEvent[] = this.getEvents()): Record<string, PieceTraceStats> {
    const acc = new Map<string, { stats: PieceTraceStats; deltas: number[] }>();
    const ensure = (key: string) => {
      let bucket = acc.get(key);
      if (!bucket) {
        bucket = { stats: emptyPieceStats(), deltas: [] };
        acc.set(key, bucket);
      }
      return bucket;
    };

    for (const ev of events) {
      if (ev.type === "NOTE_MISSED") {
        ensure(ev.piece).stats.notesMissed += 1;
        continue;
      }
      const key = ev.mappedPiece ?? "unmapped";
      const bucket = ensure(key);
      const s = bucket.stats;
      s.inputs += 1;
      if (ev.stageBlocked === "minVelocity") s.blockedMinVelocity += 1;
      else if (ev.stageBlocked === "debounce") s.blockedDebounce += 1;
      else if (ev.stageBlocked === "crosstalk") s.blockedCrosstalk += 1;
      else if (ev.stageBlocked === "disabledPiece") s.blockedDisabledPiece += 1;

      if (ev.verdict === "perfect") s.perfect += 1;
      else if (ev.verdict === "good") s.good += 1;
      else if (ev.verdict === "bad") s.bad += 1;
      else if (ev.verdict === "no_match") s.noMatch += 1;

      if (ev.deltaMs != null && Number.isFinite(ev.deltaMs)) {
        bucket.deltas.push(ev.deltaMs);
      }
    }

    const sortedKeys = [...acc.keys()].sort((a, b) => {
      const ba = acc.get(a)!.stats;
      const bb = acc.get(b)!.stats;
      const weightDiff = bb.inputs + bb.notesMissed - (ba.inputs + ba.notesMissed);
      return weightDiff !== 0 ? weightDiff : a.localeCompare(b);
    });

    const out: Record<string, PieceTraceStats> = {};
    for (const key of sortedKeys) {
      const { stats, deltas } = acc.get(key)!;
      if (deltas.length > 0) {
        const sum = deltas.reduce((a, b) => a + b, 0);
        stats.meanDeltaMs = round1(sum / deltas.length);
        stats.medianDeltaMs = round1(computeMedian(deltas));
      }
      out[key] = stats;
    }
    return out;
  }

  /** Export complete trace payload as a JSON string (including `byPiece` summary and native MIDI stats). */
  exportJson(nativeStatsOverride?: MidiTransportStats | null): string {
    const ctx = this.readContext();
    const events = this.getEvents();
    const byPiece = this.computeByPieceStats(events);
    const nativeMidiStats =
      nativeStatsOverride !== undefined
        ? nativeStatsOverride
        : (this.nativeStatsBridge?.getCachedStats() ?? null);
    const payload: Record<string, unknown> = {
      version: 2,
      exportedAt: new Date().toISOString(),
      startedAt: this.startedAtIso,
      recordOnlyWhilePlaying: this.recordOnlyWhilePlaying,
      context: ctx,
      capacity: this.capacity,
      droppedCount: this.dropped,
      counters: this.snapshotCounters(),
      byPiece,
      events,
    };
    if (nativeMidiStats) {
      payload.nativeMidiStats = nativeMidiStats;
    }
    return JSON.stringify(payload, null, 2);
  }

  /**
   * Compact chat-ready diagnostic summary:
   * - Header (song, BPM, latency, transport, crosstalk on/off, minVelocity, debounceMs, non-NoteOn traffic & callbackLagMs)
   * - Optional native Kotlin MIDI counters (`rawNoteOnCount`, `clockFilteredCount`, `multiPacketReads`, etc.)
   * - `byPiece` breakdown (inputs, blocked counts, verdicts, misses, median/mean deltaMs)
   * - Last ~25 `NOTE_MISSED` events with `nearbyRawInputs` (±250ms, including blocked inputs)
   * - Recent `BLOCKED` inputs (up to 15)
   */
  formatSummaryText(maxHighlightEvents = 25, nativeStatsOverride?: MidiTransportStats | null): string {
    const ctx = this.readContext();
    const c = this.snapshotCounters();
    const events = this.getEvents();
    const byPiece = this.computeByPieceStats(events);
    const nativeStats =
      nativeStatsOverride !== undefined
        ? nativeStatsOverride
        : (this.nativeStatsBridge?.getCachedStats() ?? null);
    const lags = events
      .filter((ev): ev is TraceInputEvent => ev.type === "INPUT" && ev.callbackLagMs != null)
      .map((ev) => ev.callbackLagMs as number);
    const otherStatusEntries = Object.entries(c.otherMidiByStatus);
    const otherStatusPart =
      otherStatusEntries.length > 0
        ? ` (${otherStatusEntries.map(([k, v]) => `${k}:${v}`).join(", ")})`
        : "";

    const lines: string[] = [
      "=== DrumTrainer MIDI Trace ===",
      translate("musica_modo_bpm_latencia_ms_so_tocando", { v0: ctx.songTitle || translate("sem_musica"), v1: ctx.mode, v2: Math.round(ctx.bpm), v3: ctx.outputLatencyMs, v4: this.recordOnlyWhilePlaying ? "ON" : "OFF" }),
      `Transport: ${ctx.midiTransport ?? "web-midi"}`,
      translate("filtros_crosstalk_minvel_debounce_ms", { v0: ctx.crosstalkEnabled ? "ON" : "OFF", v1: ctx.minVelocity, v2: ctx.debounceMs }),
      translate("totais_inputs_passaram_ignoradosforaplay_bloqueados_minv", { v0: c.totalInputs, v1: c.passedInputs, v2: c.skippedNotPlaying, v3: c.blockedMinVelocity, v4: c.blockedCrosstalk, v5: c.blockedDebounce, v6: c.blockedUnmapped, v7: c.blockedDisabledPiece, v8: c.crosstalkBypassed }),
      translate("midi_nao_noteon_cc4_pedal_noteoff_outros_pacotesmulti_ma", { v0: c.cc4Count, v1: c.noteOffCount, v2: c.otherMidiCount, otherStatusPart, v4: c.multiMessagePackets, v5: c.maxPacketBytes }),
      translate("julgamento_trace", { v0: c.verdictPerfect, v1: c.verdictGood, v2: c.verdictBad, v3: c.verdictMiss, v4: c.verdictNoMatch, v5: c.notesMissed, v6: events.length, v7: this.capacity, v8: this.dropped }),
    ];

    if (nativeStats) {
      lines.push(
        `NativeMIDI (${nativeStats.mode}): connected=${nativeStats.connected ? "YES" : "NO"} device="${nativeStats.deviceName || "-"}" bulkReads=${nativeStats.rawBulkReads} usbPkts=${nativeStats.rawUsbPackets} rawNoteOn=${nativeStats.rawNoteOnCount} rawNoteOff=${nativeStats.rawNoteOffCount} clock0xF8Filtered=${nativeStats.clockFilteredCount} multiPktReads=${nativeStats.multiPacketReads} usbErrors=${nativeStats.usbReadErrors}`,
      );
    }

    if (lags.length > 0) {
      const sortedLags = [...lags].sort((a, b) => a - b);
      const medLag = round1(computeMedian(sortedLags));
      const p95Lag = round1(sortedLags[Math.min(sortedLags.length - 1, Math.floor(sortedLags.length * 0.95))]);
      const maxLag = round1(sortedLags[sortedLags.length - 1]);
      lines.push(translate("callbacklag_n_med_ms_p95_ms_max_ms", { v0: lags.length, medLag, p95Lag, maxLag }));
    }

    const pieceEntries = Object.entries(byPiece);
    if (pieceEntries.length > 0) {
      lines.push(translate("por_peca_bypiece"));
      for (const [piece, s] of pieceEntries) {
        const deltaPart =
          s.medianDeltaMs != null && s.meanDeltaMs != null
            ? ` Δmed=${fmtSigned(s.medianDeltaMs)}ms Δmean=${fmtSigned(s.meanDeltaMs)}ms`
            : "";
        lines.push(
          translate("in_blk_v_deb_xt_ok_p_g_b_nomatch_missed", { piece, v1: s.inputs, v2: s.blockedMinVelocity, v3: s.blockedDebounce, v4: s.blockedCrosstalk, v5: s.perfect, v6: s.good, v7: s.bad, v8: s.noMatch, v9: s.notesMissed, deltaPart }),
        );
      }
    }

    const missedEvents = events.filter((ev): ev is TraceNoteMissedEvent => ev.type === "NOTE_MISSED");
    const missedTail = missedEvents.slice(-Math.max(1, maxHighlightEvents));
    if (missedTail.length > 0) {
      lines.push(translate("ultimos_note_missed", { v0: missedTail.length, MISSED_NEARBY_WINDOW_MS }));
      for (const ev of missedTail) {
        const chord = ev.expectedChordPieces.length ? `[${ev.expectedChordPieces.join("+")}]` : "[]";
        const nearby =
          ev.nearbyRawInputs.length === 0
            ? translate("nenhum_midi_ms", { MISSED_NEARBY_WINDOW_MS })
            : ev.nearbyRawInputs
                .map((r) => {
                  const noteStr = r.rawNote != null ? `n${r.rawNote}` : r.source;
                  const blockStr = r.stageBlocked ? ` BLOCKED:${r.stageBlocked}` : "";
                  const lagStr = r.callbackLagMs != null && r.callbackLagMs >= 10 ? ` lag=${Math.round(r.callbackLagMs)}ms` : "";
                  const dtSign = r.dtFromNoteMs >= 0 ? `+${r.dtFromNoteMs}` : `${r.dtFromNoteMs}`;
                  return translate("v_ms", { noteStr, v1: r.mappedPiece ?? "?", v2: r.velocity, dtSign, lagStr, blockStr });
                })
                .join(", ");
        lines.push(
          `#${ev.seq} NOTE_MISSED piece=${ev.piece} beat=${ev.beat} chord=${chord} | nearby: ${nearby}`,
        );
      }
    }

    const blockedEvents = events.filter(
      (ev): ev is TraceInputEvent => ev.type === "INPUT" && ev.stageBlocked != null,
    );
    const blockedTail = blockedEvents.slice(-Math.min(15, Math.max(1, maxHighlightEvents)));
    if (blockedTail.length > 0) {
      lines.push(translate("ultimos_blocked", { v0: blockedTail.length }));
      for (const ev of blockedTail) {
        const rawStr =
          ev.rawNote != null
            ? translate("midi_ch_v", { v0: ev.rawNote, v1: ev.channel ?? "?", v2: ev.velocity })
            : `${ev.source} v=${ev.velocity}`;
        const detailStr = formatFilterDetailInline(ev.filterDetail);
        const lagStr = ev.callbackLagMs != null && ev.callbackLagMs >= 10 ? ` lag=${Math.round(ev.callbackLagMs)}ms` : "";
        lines.push(
          `#${ev.seq} BLOCKED:${ev.stageBlocked} ${rawStr} piece=${ev.mappedPiece ?? "null"} beat=${ev.effectiveBeat ?? "?"}${lagStr}${detailStr}`,
        );
      }
    }

    if (missedTail.length === 0 && blockedTail.length === 0) {
      lines.push(translate("eventos_criticos_nenhum_registrado"));
    }

    return lines.join("\n");
  }

  private incrementBlockCounter(stage: Exclude<TraceBlockStage, null>) {
    switch (stage) {
      case "minVelocity":
        this.counters.blockedMinVelocity += 1;
        break;
      case "crosstalk":
        this.counters.blockedCrosstalk += 1;
        break;
      case "debounce":
        this.counters.blockedDebounce += 1;
        break;
      case "unmapped":
        this.counters.blockedUnmapped += 1;
        break;
      case "disabledPiece":
        this.counters.blockedDisabledPiece += 1;
        break;
    }
  }

  private pushEvent(event: HitTraceEvent) {
    if (this.count === this.capacity) {
      this.dropped += 1;
    } else {
      this.count += 1;
    }
    this.buffer[this.writeIdx] = event;
    this.writeIdx = (this.writeIdx + 1) % this.capacity;
  }

  private pushRawHistory(record: RawInputRecord) {
    this.rawHistory.push(record);
    if (this.rawHistory.length > RAW_LOOKBACK_CAPACITY) {
      this.rawHistory.shift();
    }
  }

  private readContext(): TraceContextInfo {
    const partial = this.contextProvider?.();
    return { ...DEFAULT_CONTEXT, ...partial };
  }

  private snapshotCounters(): HitTraceCounters {
    const otherMidiByStatus: Record<string, number> = {};
    for (let code = 0; code < 256; code++) {
      const n = this.otherMidiByStatusCode[code];
      if (n > 0) otherMidiByStatus[HEX_STATUS_LABELS[code]] = n;
    }
    return {
      ...this.counters,
      otherMidiByStatus,
    };
  }

  private buildSnapshot(): HitTraceSnapshot {
    return {
      enabled: this.enabled,
      recording: this.recording,
      recordOnlyWhilePlaying: this.recordOnlyWhilePlaying,
      eventCount: this.count,
      droppedCount: this.dropped,
      capacity: this.capacity,
      counters: this.snapshotCounters(),
      startedAtIso: this.startedAtIso,
    };
  }

  /**
   * Immediate notification for explicit UI toggles (`start`, `stop`, `clear`, `setEnabled`).
   * Cancels any pending deferred flush so subscribers always see the latest snapshot once.
   */
  private notify() {
    this.cancelPendingNotify();
    this.snapshotCache = this.buildSnapshot();
    this.snapshotDirty = false;
    for (const listener of this.listeners) {
      listener();
    }
  }

  /**
   * Deferred, frame-coalesced notification for high-frequency MIDI/judge hot paths.
   * Never triggers synchronous React updates or microtasks inside `onmidimessage`.
   */
  private scheduleNotify() {
    this.snapshotDirty = true;
    if (this.listeners.size === 0 || this.notifyRaf !== 0 || this.notifyTimer !== null) return;
    if (typeof requestAnimationFrame === "function") {
      this.notifyRaf = requestAnimationFrame(() => {
        this.notifyRaf = 0;
        this.flushScheduledNotify();
      });
      return;
    }
    this.notifyTimer = setTimeout(() => {
      this.notifyTimer = null;
      this.flushScheduledNotify();
    }, 0);
  }

  private flushScheduledNotify() {
    if (!this.snapshotDirty) return;
    this.snapshotCache = this.buildSnapshot();
    this.snapshotDirty = false;
    for (const listener of this.listeners) {
      listener();
    }
  }

  private cancelPendingNotify() {
    if (this.notifyRaf !== 0 && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this.notifyRaf);
      this.notifyRaf = 0;
    }
    if (this.notifyTimer !== null) {
      clearTimeout(this.notifyTimer);
      this.notifyTimer = null;
    }
  }
}

function formatFilterDetailInline(detail: TraceFilterDetail | null): string {
  if (!detail) return "";
  const parts: string[] = [];
  if (detail.strongPiece) parts.push(`strong=${detail.strongPiece}(v${detail.strongVel ?? "?"})`);
  if (detail.dtMs != null) parts.push(`dt=${Math.round(detail.dtMs)}ms`);
  if (detail.ratio != null) parts.push(`ratio=${detail.ratio.toFixed(2)}`);
  if (detail.debounceMs != null) parts.push(`deb=${detail.debounceMs}ms`);
  if (detail.minVelocity != null) parts.push(`minVel=${detail.minVelocity}`);
  if (detail.sinceHatMs != null) parts.push(`sinceHat=${Math.round(detail.sinceHatMs)}ms`);
  return parts.length ? ` {${parts.join(" ")}}` : "";
}

function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function fmtSigned(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

function nowWallMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Shared app-wide MIDI/Judge trace recorder instance. */
export const hitTrace = new HitTraceRecorder(DEFAULT_TRACE_CAPACITY);
