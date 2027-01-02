import { subscribeLocale, translate } from "../i18n/runtime";
import { AudioClock } from "../audio/AudioClock";
import {
  CALIBRATION_BPM,
  CALIBRATION_CLICKS,
  SESSION_SYNC_DEFAULT_BPM,
  buildCalibrationClickTimes,
  buildSessionSyncSchedule,
  readBrowserReportedLatency,
  type BrowserAudioLatencyInfo,
  type SessionSyncSchedule,
} from "../audio/outputLatency";
import { InstrumentRack } from "../audio/InstrumentRack";
import type { InstrumentPart } from "../audio/instrumentParts";
import { isFullKit, kitAudioChoice, voicedPieces } from "../audio/kitPlayback";
import { nextTransport, restartFileSec, type TransportHold } from "../audio/restart";
import { startPositionSec, type StartMode } from "../audio/leadIn";
import { chartNoteTimesSec } from "../audio/sync";
import { StemMixer, type StemMuteState } from "../audio/StemMixer";
import type { MidiDrumMixState } from "../audio/midiMix";
import { isDrumPieceAudibleInMidi } from "../audio/midiMix";
import { Synth, audioSettingsToSynthMix } from "../audio/Synth";
import { hitTrace } from "../debug/hitTrace";
import type { DrumSampleEngine } from "./drumSampleEngine";
import { HitJudge } from "../judge/HitJudge";
import type { JudgeDifficultyId } from "../judge/difficulty";
import {
  DEFAULT_GHOST_NOTES_PREF,
  scoreWithoutHiddenGhosts,
  type GhostNotesPref,
} from "../judge/ghostPolicy";
import { getHitWindows, type HitWindowPresetId } from "../judge/hitWindows";
import type { PieceColors } from "../pieces/colors";
import { PIECE_ORDER } from "../pieces/mapping";
import type { SessionSummary } from "../judge/scoring";
import { InputHub, type MidiDevice, type MidiMonitorEvent } from "../input/InputHub";
import type { InputSource } from "../input/hitAudio";
import type { MidiStatus } from "../input/midiMap";
import type { MidiTransportId, MidiTransportStats, NativeMidiMode } from "../input/midiTransport";
import type { GlobalSettings } from "../prefs/globalSettings";
import { beatForSheetBar } from "../notation/sheetSeek";
import type { CanvasPerformanceMode } from "../render/canvasPerformance";
import { Render } from "../render/Render";
import { scoreById } from "../score/catalog";
import { ScoreLoop } from "../score/ScoreLoop";
import { transportFromSong } from "../song/time";
import type { Song } from "../song/types";
import { songToScore } from "../song/toScore";
import { CountInGate } from "../train/CountInGate";
import { countInSpanBeats, type CountInStyle } from "../train/countIn";
import {
  BAND_FOLLOWER_PITCH_PRESERVING_MAX_DEVIATION,
  BandTempoFollower,
} from "./bandFollower";
import { conductCountIn, countInLeadMs } from "./countInConductor";
import { buildHudSnapshot, type HudSnapshot } from "./hudSnapshot";
import { RenderBridge } from "./renderBridge";
import { loopShouldRestart, selectionShouldStop, songShouldFinish } from "./sessionWatch";
import type { SummaryFinishReason } from "../train/autoRestart";
import { activeLoopSpan, emptyLoop, positionInPattern, spanPreview, type LoopMarks } from "../train/loop";
import { clampSpeed } from "../train/speed";
import type { NoteStyle } from "../prefs/uiPrefs";
import type { ExperienceMode, ThemeId } from "../theme/themes";
import type { PieceId, Score, ScoreAudio, StemId, VisualMode } from "../types/score";

export type { HudSnapshot };

export type GameSessionTelemetry = {
  seq: number;
  playTimeSec: number;
  playbackRate: number;
  visualMode: VisualMode;
  staffOnly: boolean;
  rockMoodReached: boolean;
  reason: SummaryFinishReason;
};

type HudListener = (hud: HudSnapshot) => void;

/** Composes clock, loop, judge, input, and renderers for the React shell. */
export class GameEngine {
  clock = new AudioClock();
  synth = new Synth(this.clock);
  get drumSamples(): DrumSampleEngine {
    return this.synth.sampleEngine;
  }
  stems = new StemMixer(this.clock);
  instruments = new InstrumentRack(this.clock);
  loop = new ScoreLoop(this.clock, this.synth);
  judge = new HitJudge(this.clock, this.synth, this.loop);
  input = new InputHub(this.clock, this.judge);
  render = new Render(this.clock, this.loop, this.judge);
  /** Adaptive PLL band follower ("Baterista Noob"): ±8% via pitch-preserving SignalsmithStretch. */
  readonly bandFollower = new BandTempoFollower({
    maxDeviation: BAND_FOLLOWER_PITCH_PRESERVING_MAX_DEVIATION,
  });
  private basePlaybackRate = 1;
  private frames = new RenderBridge();

  /** Where Play and Parar e Zerar put the transport. Default trims only dead silence. */
  startMode: StartMode = "silence";
  /** Fired after debounce for every pad or key hit. The shell uses it to arm extra kit pads. */
  onPieceHit: ((piece: PieceId) => void) | null = null;

  setPieceListener(listener: ((piece: PieceId) => void) | null) {
    this.onPieceHit = listener;
  }
  private firstNoteSec: number | null = null;
  /** True only while the transport is parked on the intro lead-in, not a user pause. */
  private parkedIntro = false;
  private countIn = new CountInGate();
  /** Phrase start beat when the highway is already parked on the empty count-off lead. */
  private phraseAnchor: number | null = null;
  private leadParked = false;
  private finished = false;
  private loopMarks: LoopMarks = emptyLoop();
  private summary: SessionSummary | null = null;
  private summarySeq = 0;
  private summaryReason: SummaryFinishReason | null = null;
  private activePlayMs = 0;
  private activePlayLastMarkMs: number | null = null;
  private sessionRockReached = false;
  private sessionUsedNonStaffMode = false;
  private lastPublishedTelemetry: GameSessionTelemetry | null = null;
  private moodResetNonce = 0;
  private restartPending = false;
  private lastEnabled: readonly PieceId[] = PIECE_ORDER;
  private lastAudioLoaded = false;
  private lastSeparatedStems = false;
  private lastDrumsChannelOn = true;
  private tempPadMuteBackup: boolean | null = null;
  private hudListeners = new Set<HudListener>();
  private sectionLabel = translate("secao_2");
  private nextSection = { next: "—", current: "—", barsLeft: 0 };
  private midiMonitor = translate("midi_2");
  private midiDevices: MidiDevice[] = [];
  private midiSelectedId = "";
  private midiStatus: MidiStatus = "disconnected";
  private midiTransport: MidiTransportId = "web-midi";
  private midiError: string | null = null;
  private midiHitNonce = 0;
  private midiHitText = translate("nenhum_hit_ainda");
  private lastMidiEvent: MidiMonitorEvent | null = null;
  private flashPiece: PieceId | null = null;
  private flashUntilMs = 0;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;
  private started = false;
  private loadedScore: Score | null = null;
  private ghostNotes: GhostNotesPref = DEFAULT_GHOST_NOTES_PREF;
  private rafRunning = false;
  private hudDirty = false;
  private hudFlushRaf = 0;
  private hudFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private lastHudFlushMs = 0;

  constructor() {
    this.clock.bind(
      this.synth,
      () => this.onClockTick(),
      () => {
        this.sampleActivePlayTime(this.clock.playing && !this.clock.paused && !this.countIn.counting);
        this.stems.syncToTransport();
        this.emitHud();
      },
    );
    this.judge.listeners = {
      onHud: () => this.markHudDirty(),
      onFlashPiece: (id) => {
        const now = typeof performance !== "undefined" ? performance.now() : Date.now();
        this.flashPiece = id;
        this.flashUntilMs = now + 120;
        this.markHudDirty();
        if (!this.rafRunning) {
          this.scheduleFlashClearFallback();
        }
      },
      onMatchedHit: (info) => {
        if (
          !this.bandFollower.isEnabled() ||
          !this.clock.playing ||
          this.clock.paused ||
          this.countIn.counting
        ) {
          return;
        }
        const nextMult = this.bandFollower.recordHit(info);
        if (nextMult != null) this.applyEffectivePlaybackRate();
      },
    };
    this.input.listeners = {
      onMidiMonitor: (text) => {
        this.midiMonitor = text;
        this.markHudDirty();
      },
      onMidiEvent: (event) => {
        this.lastMidiEvent = event;
        this.markHudDirty();
      },
      onDevices: (devices, selectedId) => {
        this.midiDevices = devices;
        this.midiSelectedId = selectedId;
        this.midiStatus = this.input.status;
        this.midiError = this.input.midiError;
        this.emitHud();
      },
      onStatus: (status, errorDetail) => {
        this.midiStatus = status;
        this.midiError = errorDetail ?? null;
        this.emitHud();
      },
      onHit: (text) => {
        this.midiHitText = text;
        this.midiHitNonce += 1;
        this.markHudDirty();
      },
      onPiece: (piece) => this.onPieceHit?.(piece),
      onMap: () => this.emitHud(),
      onLearn: () => this.emitHud(),
      onKind: () => this.markHudDirty(),
      onTransport: (transportId) => {
        if (this.midiTransport !== transportId) {
          this.midiTransport = transportId;
          this.emitHud();
        }
      },
    };
    this.midiTransport = this.input.getMidiTransportId();
    this.setActivePieces(PIECE_ORDER);
    this.render.soft = {
      onSectionLabel: (text) => {
        this.sectionLabel = text;
      },
      onNextSection: (info) => {
        const changed =
          info.current !== this.nextSection.current ||
          info.next !== this.nextSection.next ||
          info.barsLeft !== this.nextSection.barsLeft;
        this.nextSection = info;
        if (changed) this.markHudDirty();
      },
    };
    subscribeLocale(() => {
      this.render.invalidateLocalizedLabels();
      this.sectionLabel = translate("secao_2");
      this.emitHud();
    });
  }

  subscribe(listener: HudListener): () => void {
    this.hudListeners.add(listener);
    listener(this.snapshot());
    return () => this.hudListeners.delete(listener);
  }

  snapshot(): HudSnapshot {
    return buildHudSnapshot({
      judge: this.judge,
      notesFor: (id) => this.input.pads.notesFor(id),
      learnPiece: this.input.learnPiece,
      playing: this.clock.playing && !this.clock.paused && !this.countIn.counting,
      sectionLabel: this.sectionLabel,
      nextSection: this.nextSection,
      midiMonitor: this.midiMonitor,
      midiDevices: this.midiDevices,
      midiSelectedId: this.midiSelectedId,
      midiStatus: this.midiStatus,
      midiTransport: this.midiTransport,
      midiError: this.midiError,
      midiHitNonce: this.midiHitNonce,
      midiHitText: this.midiHitText,
      lastMidiEvent: this.lastMidiEvent,
      flashPiece: this.flashPiece,
      countIn: this.countIn.view,
      speed: this.basePlaybackRate,
      bandFollower: this.bandFollower.status(),
      positionSec: this.positionSec(),
      songTimeSec: Math.max(0, this.clock.audioTimeForBeat(this.clock.effectiveBeat())),
      moodResetNonce: this.moodResetNonce,
      durationSec: this.durationSec(),
      loopA: this.loopMarks.aSec,
      loopB: this.loopMarks.bSec,
      loopOn: this.loopMarks.enabled,
      summary: this.summary,
      summarySeq: this.summarySeq,
      summaryReason: this.summaryReason,
    });
  }

  /**
   * Mark HUD state dirty for high-frequency MIDI / judgment events.
   * Never triggers synchronous React setState or microtasks (which would run between
   * back-to-back chord `onmidimessage` macrotasks and cause 14–20 ms callback lag).
   * Flushed cleanly on the next `requestAnimationFrame` (or macrotask fallback when headless).
   */
  private markHudDirty() {
    this.hudDirty = true;
    if (this.hudListeners.size === 0) return;
    if (this.rafRunning) return;
    this.scheduleDeferredHudFlush();
  }

  /** Schedule a coalesced HUD commit for control/transport/device updates. */
  private emitHud() {
    this.hudDirty = true;
    if (this.hudListeners.size === 0) return;
    this.scheduleDeferredHudFlush();
  }

  private scheduleDeferredHudFlush() {
    if (this.hudFlushRaf !== 0 || this.hudFlushTimer !== null) return;
    if (typeof requestAnimationFrame === "function") {
      this.hudFlushRaf = requestAnimationFrame((nowMs) => {
        this.hudFlushRaf = 0;
        this.flushHudNow(nowMs);
      });
      return;
    }
    this.hudFlushTimer = setTimeout(() => {
      this.hudFlushTimer = null;
      this.flushHudNow(typeof performance !== "undefined" ? performance.now() : Date.now());
    }, 0);
  }

  private cancelDeferredHudFlush() {
    if (this.hudFlushRaf !== 0 && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(this.hudFlushRaf);
      this.hudFlushRaf = 0;
    }
    if (this.hudFlushTimer !== null) {
      clearTimeout(this.hudFlushTimer);
      this.hudFlushTimer = null;
    }
  }

  private flushHudOnFrame(nowMs: number) {
    if (this.flashPiece != null && this.flashUntilMs > 0 && nowMs >= this.flashUntilMs) {
      this.flashPiece = null;
      this.flashUntilMs = 0;
      this.hudDirty = true;
    }
    if (!this.hudDirty || this.hudListeners.size === 0) return;
    // Throttle high-frequency gameplay HUD commits to ~30Hz while playing to avoid
    // excessive React tree reconciliations on weaker Android tablets, while still
    // flushing the very first frame immediately after any chord.
    const activelyPlaying = this.clock.playing && !this.clock.paused && !this.countIn.counting;
    if (activelyPlaying && this.lastHudFlushMs > 0 && nowMs - this.lastHudFlushMs < 32) {
      return;
    }
    this.flushHudNow(nowMs);
  }

  private flushHudNow(nowMs = typeof performance !== "undefined" ? performance.now() : Date.now()) {
    this.cancelDeferredHudFlush();
    if (!this.hudDirty || this.hudListeners.size === 0) return;
    this.hudDirty = false;
    this.lastHudFlushMs = nowMs;
    const snap = this.snapshot();
    for (const l of this.hudListeners) l(snap);
  }

  private clearFlashState() {
    this.flashPiece = null;
    this.flashUntilMs = 0;
    if (this.flashTimer !== null) {
      clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
  }

  private scheduleFlashClearFallback() {
    if (this.flashTimer !== null) clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => {
      this.flashTimer = null;
      if (this.flashPiece != null) {
        this.flashPiece = null;
        this.flashUntilMs = 0;
        this.markHudDirty();
      }
    }, 120);
  }

  start(gameCanvas: HTMLCanvasElement, upperCanvas: HTMLCanvasElement) {
    this.render.attach(gameCanvas, upperCanvas);
    if (!this.started) {
      this.started = true;
      const opening = scoreById("groove_verso");
      if (opening) void this.loadScore(opening);
      void this.input.init();
      if (import.meta.env.DEV) {
        (window as unknown as { __drumEngine?: GameEngine }).__drumEngine = this;
      }
    }
    // Always (re)start the rAF loop. React StrictMode remounts cancel the previous
    // frame via stopLoop(); an early return here left the highway blank forever.
    this._startRenderLoop();
  }

  private _startRenderLoop() {
    this.rafRunning = true;
    this.frames.start(this.clock, this.render, (nowMs) => this.flushHudOnFrame(nowMs));
  }

  stopLoop() {
    this.rafRunning = false;
    this.cancelDeferredHudFlush();
    if (this.flashTimer !== null) {
      clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
    this.frames.stop(this.render);
  }

  releaseAudio() {
    this.stems.release();
  }

  async loadScore(score: Score, once = false, keepAudio = false): Promise<boolean> {
    this.firstNoteSec = null;
    this.parkedIntro = false;
    this.finished = false;
    this.summary = null;
    this.summaryReason = null;
    this.resetSessionTelemetry();
    this.countIn.stopCounting();
    this.countIn.armed = true;
    this.loopMarks = emptyLoop();
    this.clock.setLoopBeatSpan(null);
    this.synth.cancelSticks();
    this.loadedScore = score;
    this.loop.load(scoreWithoutHiddenGhosts(score, this.ghostNotes), once);
    this.clock.bpm = score.bpm;
    this.clock.beatsPerBar = score.timeSignature[0] || 4;
    if (!once) this.clock.setTransport(null);
    this.clock.stop();
    this.resetBandFollowerToBaseRate();
    this.restartPending = false;
    this.stopBackline();
    if (!keepAudio) this.stems.resetMixControls();
    this.judge.reset();
    this.render.resetVisualState();
    this.input.crosstalk.reset();
    hitTrace.resetTransientState();
    this.clearFlashState();
    this.moodResetNonce += 1;
    this.clock.silentBeforeBeat = null;
    this.leadParked = false;
    this.phraseAnchor = null;
    if (this.countIn.style !== "off") this.parkLead();
    else this.loop.ensureFuture(this.clock.startBeat);
    this.emitHud();
    if (keepAudio) {
      this.emitHud();
      return this.hasStems();
    }
    const ready = await this.stems.loadFromScoreAudio(score.audio);
    this.emitHud();
    return ready;
  }

  /**
   * Swap the chart the trainer is playing. When `keepAudio` is set, stem
   * buffers that are already decoded stay loaded.
   */
  async applyEditedChart(song: Song, keepAudio: boolean): Promise<boolean> {
    const score = songToScore(song);
    this.clock.setTransport(transportFromSong(song));
    const ready = await this.loadScore(score, true, keepAudio);
    this.firstNoteSec = chartNoteTimesSec(song)[0] ?? null;
    this.armLeadIn();
    return ready;
  }

  /** Imported song.json: tempo map, offset, and a single pass instead of the preset loop. */
  async loadImportedSong(song: Song, playback?: ScoreAudio | null): Promise<boolean> {
    const score = songToScore(song);
    if (playback) {
      score.audio = {
        drums: playback.drums ?? null,
        backing: playback.backing ?? null,
        bass: playback.bass ?? null,
        other: playback.other ?? null,
        vocals: playback.vocals ?? null,
        layers: playback.layers,
      };
    }
    this.clock.setTransport(transportFromSong(song));
    this.clock.bpm = score.bpm;
    const ready = await this.loadScore(score, true);
    this.firstNoteSec = chartNoteTimesSec(song)[0] ?? null;
    this.armLeadIn();
    return ready;
  }

  async loadPreset(id: string): Promise<boolean> {
    const score = scoreById(id);
    if (!score) return false;
    const playing = this.clock.playing && !this.clock.paused;
    const ready = await this.loadScore(score);
    if (playing) {
      if (this.countIn.enabled) await this.beginCountIn();
      else await this.clock.play();
    }
    return ready;
  }

  stopReset() {
    if (!this.finished) this.publishSummary("stopped");
    this.hardReset();
    this.restartPending = true;
    this.parkRestart();
  }

  /**
   * Smart reset executed when closing the end-of-song Summary modal:
   * pauses playback and rewinds to the first selected bar (if any), or to 0:00 otherwise,
   * so pressing Play next never plays into empty space past the song end.
   */
  resetAfterSummary(selectionStartBar: number | null) {
    this.hardReset();
    if (selectionStartBar != null && Number.isFinite(selectionStartBar)) {
      const safeBar = Math.max(0, Math.floor(selectionStartBar));
      const beat = beatForSheetBar(safeBar, this.clock.beatsPerBar);
      this.restartPending = false;
      this.clock.cueBeat(beat);
      this.loop.resetQueue(safeBar);
      this.loop.ensureFuture(beat);
      this.emitHud();
      return;
    }
    this.restartPending = true;
    this.clock.parkStopped(0);
    this.parkedIntro = false;
    this.loop.resetQueue(0);
    if (this.loop.score) this.loop.ensureFuture(this.clock.currentBeat());
    this.emitHud();
  }

  /** Start the same chart again from the cue, including the count-in when it is on. */
  async replay(): Promise<string | null> {
    this.hardReset(true);
    this.restartPending = true;
    this.parkRestart();
    return this.togglePlay();
  }

  private transportHold(): TransportHold {
    if (this.restartPending) return "stopped";
    if (this.clock.playing && !this.clock.paused) return "playing";
    if (this.clock.paused) return "paused";
    return "stopped";
  }

  private parkRestart() {
    const step = nextTransport("stopped", this.loopMarks);
    this.clock.parkStopped(step.action === "restart" ? step.atSec : restartFileSec(this.loopMarks));
    this.parkedIntro = false;
    this.loop.resetQueue();
    if (this.loop.score) this.loop.ensureFuture(this.clock.currentBeat());
    this.emitHud();
  }

  private hardReset(skipLeadIn = false) {
    this.finished = false;
    this.resetSessionTelemetry();
    this.countIn.stopCounting();
    this.countIn.armed = true;
    this.countIn.lock = false;
    this.leadParked = false;
    this.phraseAnchor = null;
    this.clock.silentBeforeBeat = null;
    this.synth.cancelSticks();
    this.clock.stop();
    this.resetBandFollowerToBaseRate();
    this.stopBackline();
    this.parkedIntro = false;
    this.loop.resetQueue();
    this.judge.reset();
    this.judge.floaters = [];
    this.render.resetVisualState();
    this.input.crosstalk.reset();
    hitTrace.resetTransientState();
    this.clearFlashState();
    this.moodResetNonce += 1;
    if (!skipLeadIn && !this.armLeadIn() && this.loop.score) this.loop.ensureFuture(this.clock.currentBeat());
    this.emitHud();
  }

  setStartMode(mode: StartMode) {
    this.startMode = mode;
    if (this.countIn.counting) this.abortCountIn();
    if (this.clock.playing && !this.clock.paused) return;
    if (!this.parkedIntro && this.clock.paused) return;
    this.clock.stop();
    this.stopBackline();
    this.parkedIntro = false;
    this.loop.resetQueue();
    this.judge.reset();
    if (!this.armLeadIn() && this.loop.score) this.loop.ensureFuture(this.clock.currentBeat());
    this.emitHud();
  }

  /** Returns a Portuguese error when the click started transport but no audio will be heard. */
  async togglePlay(): Promise<string | null> {
    if (this.countIn.counting) {
      this.abortCountIn();
      this.emitHud();
      return null;
    }
    const step = nextTransport(this.transportHold(), this.loopMarks);
    if (step.action === "pause") {
      this.clock.pause();
      this.resetBandFollowerToBaseRate();
      this.parkedIntro = false;
      this.countIn.armed = false;
      this.emitHud();
      return this.stems.playbackError;
    }
    if (step.action === "restart") {
      this.parkRestart();
      this.restartPending = false;
      this.countIn.armed = this.countIn.enabled;
    }
    if (this.countIn.enabled && this.countIn.armed) {
      this.parkedIntro = false;
      const error = await this.beginCountIn();
      this.emitHud();
      return error;
    }
    this.parkedIntro = false;
    this.countIn.armed = false;
    const resumed = await this.clock.play();
    if (!resumed) {
      this.stems.playbackError = translate("o_navegador_bloqueou_o_audio_clique_em_play_outra_vez");
    }
    this.emitHud();
    return this.stems.playbackError;
  }

  /** Hear the chart from the top, without the score popup Stop uses. */
  async testAudio(): Promise<string | null> {
    this.restartPending = false;
    this.countIn.armed = false;
    this.clock.parkStopped(0);
    this.loop.resetQueue();
    if (this.loop.score) this.loop.ensureFuture(this.clock.currentBeat());
    const resumed = await this.clock.play();
    if (!resumed) this.stems.playbackError = translate("o_navegador_bloqueou_o_audio_clique_em_testar_outra_vez");
    this.emitHud();
    return this.stems.playbackError;
  }

  syncAudible(
    enabled: readonly PieceId[],
    audioLoaded: boolean,
    options?: { separatedStems?: boolean; drumsChannelOn?: boolean },
  ) {
    this.lastEnabled = enabled;
    this.lastAudioLoaded = audioLoaded;
    const separatedStems = options?.separatedStems ?? this.lastSeparatedStems;
    const drumsChannelOn = options?.drumsChannelOn ?? this.lastDrumsChannelOn;
    this.lastSeparatedStems = separatedStems;
    this.lastDrumsChannelOn = drumsChannelOn;

    const full = isFullKit(enabled);
    const choice = kitAudioChoice(audioLoaded, full, separatedStems);
    this.stems.setSuspended(choice.suspendAudio);
    if (choice.suspendAudio) this.stems.stop();
    this.instruments.setForceAllAudible(false);

    // Partial kit replaces drums with WAV/synth samples ONLY when the drum channel is active.
    const replaceDrumsWithSamples = audioLoaded && !full && drumsChannelOn;
    this.loop.autoVoice = replaceDrumsWithSamples;
    this.loop.voiced = new Set(
      voicedPieces({
        audioLoaded,
        fullKit: full,
        guide: this.clock.guide,
        enabled,
        drumsChannelOn,
      }),
    );
    return choice;
  }

  setStemMuted(id: StemId, muted: boolean) {
    this.stems.setMuted(id, muted);
  }

  setStemVolume(id: StemId, volume: number) {
    this.stems.setVolume(id, volume);
  }

  setFullMixVolume(volume: number) {
    this.stems.setFullMixVolume(volume);
  }

  setFullMix(on: boolean) {
    this.stems.setFullMix(on);
  }

  /** Shift an imported chart against the audio. File playback stays put. */
  setChartOffset(offsetSec: number) {
    if (this.countIn.counting) this.abortCountIn();
    this.clock.setSongOffsetSec(offsetSec);
    if (this.clock.playing && !this.clock.paused) {
      this.stems.syncToTransport();
    } else if (this.parkedIntro) {
      this.armLeadIn();
    }
    this.loop.ensureFuture(this.clock.currentBeat());
    this.emitHud();
  }

  /**
   * Park at the lead-in when skipping is on and the transport is not already
   * playing. Returns whether the playhead moved off the start.
   */
  armLeadIn(): boolean {
    const mix = this.startMode === "silence" ? this.stems.audibleMix() : null;
    const start = startPositionSec(this.startMode, {
      samples: mix?.samples ?? null,
      sampleRate: mix?.sampleRate ?? 0,
      firstNoteSec: this.firstNoteSec,
      offsetSec: this.clock.songOffsetSec,
    });
    if (start <= 0.02) return false;
    this.leadParked = false;
    this.phraseAnchor = null;
    const beat = this.clock.cueFilePosition(start);
    this.parkedIntro = true;
    this.loop.resetQueue();
    this.judge.reset();
    this.judge.floaters = [];
    this.moodResetNonce += 1;
    this.loop.ensureFuture(beat);
    return true;
  }

  setInstrumentParts(parts: InstrumentPart[]) {
    this.instruments.load(parts);
  }

  setInstrumentAudible(ids: ReadonlySet<string>) {
    this.instruments.setAudible(ids);
  }

  setInstrumentVolume(id: string, volume: number) {
    this.instruments.setVolume(id, volume);
  }

  /**
   * Apply MIDI Mode per-drum-group mute/volume filtering to both the lookahead scheduler
   * (`ScoreLoop`) and per-group GainNodes (`Synth`, ~15 ms smooth fade).
   * Pass `null` when leaving MIDI Mode.
   */
  setMidiDrumMix(state: MidiDrumMixState | null) {
    this.synth.applyGuideDrumMix(state);
    this.loop.guidePieceFilter = state ? (piece) => isDrumPieceAudibleInMidi(state, piece) : null;
  }

  setAudioSilenced(on: boolean) {
    this.stems.setSilenced(on);
  }

  /**
   * Swap in separated stems without parking the transport.
   * Callers set the drum mute first so the new buffers start at that gain.
   */
  async replaceStemsLive(parts: Parameters<StemMixer["loadLocal"]>[0]) {
    this.stems.setVolume("drums", 0.7);
    this.stems.loadLocal(parts);
    this.emitHud();
  }

  async attachSeparated(parts: Parameters<StemMixer["loadLocal"]>[0]) {
    this.parkedIntro = false;
    this.countIn.counting = false;
    this.synth.cancelSticks();
    this.clock.stop();
    this.stopBackline();
    this.stems.loadLocal(parts);
    this.stems.setVolume("drums", 0);
    this.loop.resetQueue();
    this.judge.reset();
    if (this.loop.score) this.loop.ensureFuture(this.clock.startBeat);
    this.emitHud();
  }

  setStemSolo(id: StemId | null) {
    this.stems.setSolo(id);
  }

  stemMuteState(): StemMuteState {
    return this.stems.getMuteState();
  }

  hasStems(): boolean {
    return this.stems.hasStems();
  }

  /** Stem buffers currently decoded into AudioContext. */
  loadedStemIds(): StemId[] {
    return this.stems.loadedStemIds();
  }

  hasFullMix(): boolean {
    return this.stems.hasFullMix();
  }

  setBandFollowDrummer(enabled: boolean) {
    const changed = this.bandFollower.setEnabled(enabled);
    if (changed) {
      this.applyEffectivePlaybackRate();
      return;
    }
    this.emitHud();
  }

  /** Set the user's baseline playback speed cleanly (used when loading a song/preset). */
  setBasePlaybackRate(rate: number) {
    this.basePlaybackRate = clampSpeed(rate);
    this.bandFollower.reset();
    this.clock.setPlaybackRate(this.basePlaybackRate);
  }

  async setPlaybackRate(rate: number) {
    this.basePlaybackRate = clampSpeed(rate);
    this.bandFollower.reset();
    if (this.countIn.counting) this.abortCountIn();
    this.applyEffectivePlaybackRate(true);
  }

  private resetBandFollowerToBaseRate() {
    this.bandFollower.reset();
    if (Math.abs(this.clock.playbackRate - this.basePlaybackRate) >= 0.0005) {
      this.clock.setPlaybackRate(this.basePlaybackRate);
    }
  }

  private applyEffectivePlaybackRate(force = false) {
    const next = clampSpeed(this.basePlaybackRate * this.bandFollower.currentMultiplier());
    if (!force && Math.abs(next - this.clock.playbackRate) < 0.0005) {
      this.emitHud();
      return;
    }
    // Apply immediately so visuals, metronome, scoring, and stretched audio update live without pausing.
    this.instruments.silence();
    this.clock.setPlaybackRate(next);
    const audioLoaded = this.hasStems() || this.lastAudioLoaded;
    const choice = this.syncAudible(this.lastEnabled, audioLoaded);
    if (this.clock.playing && !this.clock.paused) {
      if (!choice.suspendAudio) this.stems.syncLiveRate();
      else this.stems.stop();
    }
    this.emitHud();
  }

  /** Live BPM change when playing a preset or chart without decoded audio stems. */
  setLiveBpm(bpm: number) {
    this.instruments.silence();
    this.clock.setBpm(bpm);
    this.emitHud();
  }

  setCountInStyle(style: CountInStyle) {
    this.countIn.style = style;
    this.countIn.enabled = style !== "off";
    if (style === "off" && this.countIn.counting) this.abortCountIn();
    this.syncContinuousSectionLoop();
    this.emitHud();
  }

  setCountIn(enabled: boolean, onLoop: boolean) {
    this.countIn.onLoop = onLoop;
    if (!enabled) this.setCountInStyle("off");
    else if (this.countIn.style === "off") this.setCountInStyle("classic");
    else {
      this.syncContinuousSectionLoop();
      this.emitHud();
    }
  }

  /** Stop playback without opening the score summary. Used when the player changes. */
  haltSession() {
    this.abortCountIn();
    this.clock.silentBeforeBeat = null;
    this.clock.stop();
    this.resetBandFollowerToBaseRate();
    this.stopBackline();
    this.synth.cancelSticks();
    this.finished = false;
    this.summary = null;
    this.summaryReason = null;
    this.resetSessionTelemetry();
    this.restartPending = true;
    this.leadParked = false;
    this.phraseAnchor = null;
    this.parkedIntro = false;
    this.loop.resetQueue();
    this.judge.reset();
    this.judge.floaters = [];
    this.render.resetVisualState();
    this.input.crosstalk.reset();
    hitTrace.resetTransientState();
    this.clearFlashState();
    this.moodResetNonce += 1;
    if (this.loop.score) this.loop.ensureFuture(this.clock.startBeat);
    this.emitHud();
  }

  leadMs(bpm: number): number {
    return countInLeadMs(this.clock.beatsPerBar, this.countIn.style, bpm);
  }

  /** Empty highway, parked one count-off before beat 0. */
  parkLead() {
    const span = countInSpanBeats(this.clock.beatsPerBar || 4, this.countIn.style);
    this.countIn.stopCounting();
    this.clock.silentBeforeBeat = null;
    this.synth.cancelSticks();
    this.clock.stop();
    this.stopBackline();
    this.loop.resetQueue();
    this.judge.reset();
    this.judge.floaters = [];
    this.moodResetNonce += 1;
    if (span <= 0) {
      this.leadParked = false;
      this.phraseAnchor = null;
      if (this.loop.score) this.loop.ensureFuture(this.clock.startBeat);
      this.emitHud();
      return;
    }
    this.clock.cueBeat(-span);
    this.phraseAnchor = 0;
    this.leadParked = true;
    if (this.loop.score) this.loop.ensureFuture(this.clock.currentBeat());
    this.emitHud();
  }

  async beginCountedPlay(): Promise<boolean> {
    if (!this.countIn.enabled) {
      this.leadParked = false;
      this.phraseAnchor = null;
      return this.clock.play();
    }
    await this.beginCountIn();
    return this.clock.playing && !this.clock.paused;
  }

  setLoop(marks: LoopMarks) {
    this.loopMarks = marks;
    this.syncContinuousSectionLoop();
    this.emitHud();
  }

  /**
   * Synchronize `AudioClock` and `ScoreLoop` with the active A–B section loop so continuous
   * looping uses an unrolled monotonic timeline (zero resets, zero dropped downbeats on wrap).
   * When explicit count-in-on-loop is armed, leaves the explicit pause-for-count-in path in charge.
   */
  private syncContinuousSectionLoop() {
    const span = activeLoopSpan(this.loopMarks);
    const useContinuous = span != null && !(this.countIn.enabled && this.countIn.onLoop);
    const beatSpan = useContinuous
      ? {
          startBeat: Math.max(0, this.clock.rawBeatForFileTime(span.a)),
          endBeat: Math.max(0, this.clock.rawBeatForFileTime(span.b)),
        }
      : null;
    const valid = beatSpan && beatSpan.endBeat - beatSpan.startBeat > 1e-4 ? beatSpan : null;
    this.clock.setLoopBeatSpan(valid);
    this.loop.setSectionLoop(valid, this.clock.currentBeat());
    if (this.clock.playing && !this.clock.paused) {
      this.stems.syncToTransport();
    }
  }

  setActivePieces(pieces: readonly PieceId[]) {
    this.lastEnabled = pieces;
    const enabled = new Set(pieces);
    this.judge.enabled = enabled;
    this.render.enabledPieces = enabled;
  }

  private prepareSeek() {
    this.parkedIntro = false;
    this.leadParked = false;
    this.phraseAnchor = null;
    this.restartPending = false;
    this.finished = false;
    this.clock.silentBeforeBeat = null;
    this.countIn.armed = false;
    this.instruments.silence();
    this.judge.clearChordMemory();
    this.resetBandFollowerToBaseRate();
    this.moodResetNonce += 1;
  }

  seekFile(filePos: number, keepPlaying = false) {
    const wasPlaying = this.clock.playing && !this.clock.paused && !this.countIn.counting;
    if (this.countIn.counting) this.abortCountIn();
    const playing = keepPlaying || wasPlaying;
    this.prepareSeek();
    this.clock.seekFile(Math.max(0, filePos), playing);
    const targetBeat = this.clock.currentBeat();
    const fromBar = Math.max(0, Math.floor(targetBeat / Math.max(1, this.clock.beatsPerBar)));
    this.loop.resetQueue(fromBar);
    this.loop.ensureFuture(targetBeat);
    this.emitHud();
  }

  /** Jump playhead, highway, stems, and score queue to an exact musical beat. */
  seekToBeat(beat: number) {
    const wasPlaying = this.clock.playing && !this.clock.paused && !this.countIn.counting;
    if (this.countIn.counting) this.abortCountIn();
    const safeBeat = Number.isFinite(beat) ? Math.max(0, beat) : 0;
    const safeBar = Math.floor(safeBeat / Math.max(1, this.clock.beatsPerBar));
    this.prepareSeek();
    this.clock.seekBeat(safeBeat, wasPlaying);
    this.loop.resetQueue(safeBar);
    this.loop.ensureFuture(safeBeat);
    this.emitHud();
  }

  /** Jump playhead, highway, stems, and score queue to the downbeat of `bar`. */
  seekToBar(bar: number) {
    const safeBar = Number.isFinite(bar) ? Math.max(0, Math.floor(bar)) : 0;
    this.seekToBeat(beatForSheetBar(safeBar, this.clock.beatsPerBar));
  }

  positionSec(): number {
    const file = this.clock.projectedAudioTimeForBeat(this.clock.currentBeat());
    return positionInPattern(file, this.patternSpanSec(), this.loop.once);
  }

  durationSec(): number {
    const audio = this.stems.longestDuration();
    if (this.loop.once) {
      const beats = Math.max(1, this.loop.patternBars * this.clock.beatsPerBar);
      return Math.max(audio, this.clock.audioTimeForBeat(beats), 1);
    }
    return Math.max(this.patternSpanSec(), 1);
  }

  private patternSpanSec(): number {
    const beats = Math.max(1, this.loop.patternBars * this.clock.beatsPerBar);
    return Math.abs(this.clock.audioTimeForBeat(beats) - this.clock.audioTimeForBeat(0));
  }

  private onClockTick() {
    const activelyPlaying = this.clock.playing && !this.clock.paused && !this.countIn.counting;
    this.sampleActivePlayTime(activelyPlaying);
    if (activelyPlaying && this.render.mode !== "staff") {
      this.sessionUsedNonStaffMode = true;
    }
    if (this.consumeLoop()) return;
    if (this.consumeSelectionStop()) return;
    if (this.loop.score) this.loop.ensureFuture(this.clock.currentBeat());
    this.loop.scheduleGuideWindow();
    this.instruments.schedule();
    this.refreshCountIn();
    if (
      this.bandFollower.isEnabled() &&
      this.clock.playing &&
      !this.clock.paused &&
      !this.countIn.counting
    ) {
      const beat = this.clock.effectiveBeat();
      const audioSec = Math.max(0, this.clock.audioTimeForBeat(beat));
      const nextMult = this.bandFollower.tick(audioSec, beat);
      if (nextMult != null) this.applyEffectivePlaybackRate();
    }
    this.maybeFinish();
  }

  private stopBackline() {
    this.stems.stop();
    this.instruments.silence();
  }

  private passagePositionSec(spanEnd: number): number {
    const file = this.clock.audioTimeForBeat(this.clock.currentBeat());
    const patternSpan = this.patternSpanSec();
    if (!this.loop.once && patternSpan > 0 && spanEnd >= patternSpan - 0.02) {
      return Math.max(0, file);
    }
    return positionInPattern(file, patternSpan, this.loop.once);
  }

  private consumeLoop(): boolean {
    // When the continuous unrolled section loop is active on AudioClock + ScoreLoop,
    // notes, metronome, hit matching, and hardware audio loop seamlessly without ever seeking or resetting.
    if (this.clock.loopBeatSpan != null) return false;
    const span = activeLoopSpan(this.loopMarks);
    if (!span) return false;
    const playing = this.clock.playing && !this.clock.paused;
    if (!loopShouldRestart({
      marks: this.loopMarks,
      position: this.passagePositionSec(span.b),
      counting: this.countIn.counting,
      locked: this.countIn.lock,
      playing,
    })) return false;
    if (this.countIn.enabled && this.countIn.onLoop) {
      this.enterLoopCountIn(span.a);
      return true;
    }
    return false;
  }

  private consumeSelectionStop(): boolean {
    const span = spanPreview(this.loopMarks);
    if (!span) return false;
    const playing = this.clock.playing && !this.clock.paused;
    if (!selectionShouldStop({
      marks: this.loopMarks,
      position: this.passagePositionSec(span.b),
      counting: this.countIn.counting,
      locked: this.countIn.lock,
      playing,
    })) return false;
    this.parkSelectionStart(span.a);
    return true;
  }

  private parkSelectionStart(startSec: number) {
    this.synth.cancelSticks();
    this.stopBackline();
    this.prepareSeek();
    this.clock.seekFile(startSec, false);
    const beat = this.clock.currentBeat();
    const fromBar = Math.max(0, Math.floor(beat / Math.max(1, this.clock.beatsPerBar)));
    this.loop.resetQueue(fromBar);
    this.loop.ensureFuture(beat);
    this.emitHud();
  }

  private enterLoopCountIn(filePos: number) {
    if (this.countIn.lock) return;
    this.countIn.lock = true;
    this.countIn.counting = true;
    this.synth.cancelSticks();
    this.clock.seekFile(filePos, false);
    this.loop.resetQueue();
    this.loop.ensureFuture(this.clock.currentBeat());
    void this.beginCountIn().finally(() => {
      this.countIn.lock = false;
    });
  }

  private async beginCountIn(): Promise<string | null> {
    const result = await conductCountIn(
      {
        clock: this.clock,
        synth: this.synth,
        stems: this.stems,
        loop: this.loop,
        judge: this.judge,
        gate: this.countIn,
        leadParked: this.leadParked,
        phraseAnchor: this.phraseAnchor,
        finished: this.finished,
      },
      () => this.emitHud(),
    );
    this.leadParked = result.leadParked;
    this.phraseAnchor = result.phraseAnchor;
    this.finished = result.finished;
    return result.error;
  }

  private abortCountIn() {
    this.countIn.cancel();
    this.clock.silentBeforeBeat = null;
    this.synth.cancelSticks();
    if (this.clock.playing) this.clock.pause();
    this.stopBackline();
  }

  private ctxTime(): number | null {
    return this.clock.ctx ? this.clock.ctx.currentTime : null;
  }

  private refreshCountIn() {
    if (!this.countIn.counting) {
      if (this.clock.silentBeforeBeat != null) {
        this.clock.silentBeforeBeat = null;
        this.emitHud();
      }
      return;
    }
    const visualNow = this.clock.effectiveNow();
    if (this.countIn.advance(visualNow, this.ctxTime() != null ? visualNow : null)) this.emitHud();
  }

  private maybeFinish() {
    const endBeat = this.loop.patternBars * this.clock.beatsPerBar;
    if (!songShouldFinish({
      finished: this.finished,
      counting: this.countIn.counting,
      locked: this.countIn.lock,
      once: this.loop.once,
      loopOn: Boolean(activeLoopSpan(this.loopMarks)),
      playing: this.clock.playing && !this.clock.paused,
      now: this.clock.effectiveNow(),
      endAt: this.clock.timeForBeat(endBeat),
      graceSec: getHitWindows(this.judge.windowPreset).poorMs / 1000,
    })) return;
    this.judge.scanMisses();
    this.finished = true;
    this.publishSummary("completed");
    this.clock.pause();
    this.stopBackline();
  }

  getLastSessionTelemetry(): GameSessionTelemetry | null {
    return this.lastPublishedTelemetry ? { ...this.lastPublishedTelemetry } : null;
  }

  private resetSessionTelemetry() {
    this.activePlayMs = 0;
    this.activePlayLastMarkMs = null;
    this.sessionRockReached = false;
    this.sessionUsedNonStaffMode = this.render.mode !== "staff";
  }

  private sampleActivePlayTime(activelyPlaying: boolean) {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (activelyPlaying) {
      if (this.activePlayLastMarkMs !== null) {
        const dt = now - this.activePlayLastMarkMs;
        if (dt > 0) this.activePlayMs += Math.min(2000, dt);
      }
      this.activePlayLastMarkMs = now;
      return;
    }
    if (this.activePlayLastMarkMs !== null) {
      const dt = now - this.activePlayLastMarkMs;
      if (dt > 0) this.activePlayMs += Math.min(2000, dt);
      this.activePlayLastMarkMs = null;
    }
  }

  private publishSummary(reason: SummaryFinishReason) {
    this.sampleActivePlayTime(false);
    const summary = this.judge.summary();
    if (summary.perfect + summary.good + (summary.poor ?? 0) + summary.miss === 0) return;
    const playTimeSec = Math.round((this.activePlayMs / 1000) * 10) / 10;
    summary.playTimeSec = playTimeSec;
    this.summary = summary;
    this.summaryReason = reason;
    this.summarySeq += 1;
    this.lastPublishedTelemetry = {
      seq: this.summarySeq,
      playTimeSec,
      playbackRate: this.basePlaybackRate,
      visualMode: this.render.mode,
      staffOnly: this.render.mode === "staff" && !this.sessionUsedNonStaffMode,
      rockMoodReached: this.sessionRockReached,
      reason,
    };
    this.hudDirty = true;
    this.flushHudNow();
  }

  setMode(mode: VisualMode) {
    this.render.mode = mode;
    this.render.requestResize();
    if (mode !== "staff" && this.clock.playing && !this.clock.paused && !this.countIn.counting) {
      this.sessionUsedNonStaffMode = true;
    }
  }

  setZoom(z: number) {
    this.render.zoom = z;
  }

  setColoredNotes(v: boolean) {
    this.render.coloredNotes = v;
  }

  setNoteStyle(style: NoteStyle) {
    this.render.noteStyle = style;
  }

  /** Highway colors only. Does not move notes or change judgment. */
  setStageTheme(theme: ThemeId) {
    this.render.stageTheme = theme;
  }

  /** Experience mode (controls playful decor independently of color theme). */
  setExperienceMode(mode: ExperienceMode) {
    this.render.experienceMode = mode;
  }

  /** Toggle decorative visual effects (star trails, drifting clouds, blinking background notes). */
  setVisualEffects(on: boolean) {
    this.render.setVisualEffects(on);
  }

  setVisualOptions(opts: { noteParticles?: boolean; themeAnimations?: boolean; streakGlow?: boolean }) {
    this.render.setVisualOptions(opts);
  }

  setPerformanceMode(mode: CanvasPerformanceMode) {
    this.render.setPerformanceMode(mode);
  }

  setRockActive(on: boolean) {
    this.render.setRockActive(on);
    if (on && this.clock.playing && !this.clock.paused && !this.countIn.counting) {
      this.sessionRockReached = true;
    }
  }

  /** Configure sticking display (explicit vs auto), R/L vs D/E notation, and left-handed mirroring on 2D/3D tracks. */
  setStickingOptions(options: {
    showSticking: boolean;
    autoSticking: boolean;
    useUniversalNotation: boolean;
    leftHanded?: boolean;
    locale?: string;
  }) {
    this.render.showSticking = options.showSticking;
    this.render.autoSticking = options.autoSticking;
    this.render.useUniversalStickingNotation = options.useUniversalNotation;
    if (options.leftHanded !== undefined) this.render.leftHanded = options.leftHanded;
    if (options.locale !== undefined) this.render.locale = options.locale;
    this.loop.setAutoSticking(options.autoSticking);
  }

  /** Apply hardware, global audio mixer, and MIDI filters shared across all profiles. */
  applyGlobalSettings(global: GlobalSettings) {
    this.input.setDebounceMs(global.midi.debounceMs);
    this.input.setMinVelocity(global.midi.minVelocity);
    this.input.setGhostMinVelocity(global.midi.ghostMinVelocity);
    this.input.setMinVelocityByPiece(global.midi.minVelocityByPiece);
    this.judge.minVelocity = global.midi.minVelocity;
    this.judge.ghostMinVelocity = global.midi.ghostMinVelocity;
    this.judge.minVelocityByPiece = { ...(global.midi.minVelocityByPiece ?? {}) };
    this.input.setPreferredDeviceId(global.midi.selectedDeviceId);
    this.setCrosstalkFilter(global.midi.crosstalkFilter);
    this.clock.setLatency(global.audio.latencyMs);
    this.clock.setMasterGain(global.audio.masterVolume, global.audio.masterMuted);
    this.synth.setMix(audioSettingsToSynthMix(global.audio));
    this.stems.setMaster(global.audio.backingVolume);
    if (
      this.input.isNativeMidiActive() &&
      global.midi.nativeTransportMode &&
      global.midi.nativeTransportMode !== this.input.getNativeMidiMode()
    ) {
      void this.setNativeMidiMode(global.midi.nativeTransportMode);
    }
    if (
      !this.input.isNativeMidiActive() &&
      global.midi.selectedDeviceId &&
      global.midi.selectedDeviceId !== this.midiSelectedId &&
      this.midiDevices.some((device) => device.id === global.midi.selectedDeviceId)
    ) {
      void this.input.selectDevice(global.midi.selectedDeviceId);
    }
  }

  async setNativeMidiMode(mode: NativeMidiMode): Promise<boolean> {
    const ok = await this.input.setNativeMidiMode(mode);
    this.midiTransport = this.input.getMidiTransportId();
    this.emitHud();
    return ok;
  }

  async getNativeMidiStats(): Promise<MidiTransportStats | null> {
    return this.input.getNativeMidiStats();
  }

  getCachedNativeMidiStats(): MidiTransportStats | null {
    return this.input.getCachedNativeMidiStats();
  }

  async resetNativeMidiStats(): Promise<void> {
    await this.input.resetNativeMidiStats();
  }

  async refreshMidiDevices(): Promise<void> {
    await this.input.refreshDevices();
  }

  /** Re-run Web MIDI initialization directly (ideal for click/tap user gesture recovery). */
  async reconnectMidi(): Promise<boolean> {
    return this.input.initMidi(true);
  }

  /** Plays a short groove preview respecting the global mixer (used by Start Screen "Testar Som"). */
  async playSoundTest(): Promise<boolean> {
    return this.synth.playTestGroove();
  }

  /** Plays 4 metronome clicks for latency/audio calibration. */
  async playMetronomeTest(bpm = 100): Promise<boolean> {
    return this.synth.playMetronomeTest(bpm);
  }

  /** Informational browser-reported outputLatency + baseLatency (never replaces profile compensation). */
  getBrowserLatencyInfo(): BrowserAudioLatencyInfo {
    return readBrowserReportedLatency(this.clock.ctx);
  }

  /** Current AudioContext timestamp in seconds (or null if context has not started yet). */
  getAudioTimeSec(): number | null {
    return this.clock.ctx ? this.clock.ctx.currentTime : null;
  }

  /**
   * Schedules a sequence of metronome clicks on `AudioContext.currentTime` for the interactive
   * device latency calibrator, giving enough lead-in so even high-latency Bluetooth outputs
   * never clip the first click.
   */
  async scheduleCalibrationClicks(
    bpm = CALIBRATION_BPM,
    count = CALIBRATION_CLICKS,
  ): Promise<{ clickTimesSec: number[]; nowSec: number } | null> {
    const ctx = this.clock.ensure();
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return null;
      }
    }
    if (ctx.state !== "running") return null;
    const nowSec = ctx.currentTime;
    const leadSec = Math.max(0.45, Math.max(0, this.clock.latencyMs) / 1000 + 0.15);
    const clickTimesSec = buildCalibrationClickTimes(nowSec + leadSec, bpm, count);
    for (let i = 0; i < clickTimesSec.length; i++) {
      this.synth.click(clickTimesSec[i], i % 4 === 0);
    }
    return { clickTimesSec, nowSec };
  }

  /**
   * Schedules the 2-bar Session Sync click sequence (Bar 1: Listen 1-2-3-4, Bar 2: Tap 1-2-3-4)
   * directly on raw `AudioContext.currentTime` without applying any previous latency offset.
   */
  async scheduleSessionSyncClicks(
    bpm = SESSION_SYNC_DEFAULT_BPM,
  ): Promise<{ schedule: SessionSyncSchedule; nowSec: number } | null> {
    const ctx = this.clock.ensure();
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return null;
      }
    }
    if (ctx.state !== "running") return null;
    const nowSec = ctx.currentTime;
    const firstClickSec = nowSec + 0.35;
    const schedule = buildSessionSyncSchedule(firstClickSec, bpm);
    for (let i = 0; i < schedule.allClicksSec.length; i++) {
      this.synth.click(schedule.allClicksSec[i], i % 4 === 0);
    }
    return { schedule, nowSec };
  }

  /**
   * Temporarily mutes live synthesized pad audio (e.g. during Session Sync overlay)
   * without mutating persisted global settings, restoring the previous state on release.
   */
  setTemporaryPadMute(on: boolean) {
    if (on) {
      if (this.tempPadMuteBackup === null) {
        this.tempPadMuteBackup = this.synth.getMix().muteInternalPads;
      }
      this.synth.setMix({ muteInternalPads: true });
      return;
    }
    if (this.tempPadMuteBackup !== null) {
      this.synth.setMix({ muteInternalPads: this.tempPadMuteBackup });
      this.tempPadMuteBackup = null;
    }
  }

  /**
   * Temporarily intercepts live drum/MIDI/gamepad hits for the latency calibrator, restoring
   * any previous interceptor cleanly on dispose.
   */
  subscribeCalibrationHits(
    onTap: (audioTimeSec: number, source: InputSource) => void,
  ): () => void {
    const previous = this.input.getHitInterceptor();
    this.input.setHitInterceptor((_pieceId, _velocity, source) => {
      const ctx = this.clock.ctx;
      if (ctx && ctx.state === "running") {
        onTap(ctx.currentTime, source);
      }
    });
    return () => {
      if (this.input.getHitInterceptor() !== previous) {
        this.input.setHitInterceptor(previous);
      }
    };
  }

  /** Set the 4-level hit-judgment difficulty. */
  setJudgeDifficulty(difficulty: JudgeDifficultyId) {
    this.judge.difficulty = difficulty;
  }

  /** Profile ghost-note policy. Hide reloads the playable score without ghost notes. */
  setGhostNotes(pref: GhostNotesPref) {
    this.ghostNotes = pref;
    this.judge.ghostNotes = pref;
    if (!this.loadedScore) return;
    const once = this.loop.once;
    this.loop.load(scoreWithoutHiddenGhosts(this.loadedScore, pref), once);
    this.loop.ensureFuture(this.clock.effectiveBeat());
    this.emitHud();
  }

  /** Set the unified hit-window timing tolerance preset (adult vs kid). */
  setHitWindowPreset(preset: HitWindowPresetId) {
    this.judge.windowPreset = preset;
  }

  /** Toggle MIDI crosstalk & accidental hi-hat pedal chick suppression. */
  setCrosstalkFilter(on: boolean) {
    this.input.setCrosstalkFilter(on);
    this.judge.ignoreAccidentalPedal = on;
  }

  setLanes(lanes: readonly PieceId[]) {
    this.render.lanes = lanes;
  }

  setPieceColors(colors: PieceColors) {
    this.render.colors = colors;
  }

  getBpm() {
    return this.clock.bpm;
  }
}
