import { useI18n } from "../../i18n/I18nProvider";
import { translate } from "../../i18n/runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { hitTrace } from "../../debug/hitTrace";
import { useWakeLock } from "../../hooks/useWakeLock";
import type { GameEngine } from "../../engine/GameEngine";
import {
  canAdvanceRoadmapAtBpm,
  resolvePracticeTempoGoal,
  seedAdaptiveTempo,
  stepAdaptiveTempo,
  syncAdaptiveTempoBpm,
  type PracticeTempoGoal,
} from "../../engine/practiceLearnKit";
import {
  WaitModeEngine,
  type CallResponsePauseId,
  type PracticeStartMode,
  type WaitChallengeProgress,
  type WaitChordMode,
  type WaitDifficulty,
  type WaitPassReport,
  type WaitSnapshot,
} from "../../engine/waitMode";
import type { TempoState } from "../../learn/tempo";
import { formatBarRangeLabel, type WaitPassage } from "../../engine/waitPassage";
import { shouldPlayHitSound, type InputSource } from "../../input/hitAudio";
import { sanitizeCallbackLagMs } from "../../input/InputHub";
import {
  defaultTimingToleranceForExperienceMode,
  type TimingToleranceId,
} from "../../judge/hitWindows";
import { inferAutoSticking, isFootPiece, type StickingOrigin } from "../../notation/sticking";
import { WAIT_GUTTER_PX } from "../../notation/waitLayout";
import type { PieceColors } from "../../pieces/colors";
import { formatDeltaMs, judgmentText } from "../../engine/hud";
import { useViewportLayoutBudget } from "../../layout/useViewportLayoutBudget";
import {
  browserPrefs,
  readBottomSheetFlow,
  readPracticeStartMode,
  readSheetDock,
  writeBottomSheetFlow,
  writePracticeStartMode,
  writeSheetDock,
  type BottomSheetFlow,
  type NoteStyle,
  type SheetDockPosition,
  type SheetFormPref,
} from "../../prefs/uiPrefs";
import {
  chordModeToPracticePlayMode,
  practicePlayModeToChordMode,
  practiceStartModeToWaitStartMode,
  viewModeToVisualMode,
  visualModeToViewMode,
  waitStartModeToPracticeStartMode,
  type ProfilePrefs,
} from "../../profiles/prefs";
import { ThemeBackdrop } from "../../theme/ThemeBackdrop";
import { getThemeById, type ExperienceMode, type ThemeId } from "../../theme/themes";
import type { Hand, PieceId, VisualMode } from "../../types/score";
import { useAudioSession } from "../AudioSessionContext";
import { hudFeedback } from "../hudFeedback";
import { resolveMascotForSession, type MascotChoice } from "../mascot/mood";
import { useMascotMood } from "../mascot/useMascotMood";
import { PlayStage, type PlayStagePracticeHandle } from "../play/PlayStage";
import { createPracticeSheetClock, passageToPlayScore } from "../play/practiceBridge";
import { ghostsAreHidden } from "../../judge/ghostPolicy";
import { WaitModeHeader, type WaitWarmupControls } from "./WaitModeHeader";
import {
  WaitBriefingCard,
  WaitMiniGameHud,
  WaitResultCard,
  type WaitResultConsistencyFeedback,
} from "./WaitMiniGameOverlays";

const METRONOME_LOOKAHEAD_SEC = 0.1;

type Props = {
  passage: WaitPassage;
  engine: GameEngine;
  colors: PieceColors;
  colored: boolean;
  initialEnabledPieces: readonly PieceId[];
  initialMetronome: boolean;
  noteStyle: NoteStyle;
  experienceMode?: ExperienceMode;
  timingTolerance?: TimingToleranceId;
  theme: ThemeId;
  backLabel?: string;
  warmup?: WaitWarmupControls;
  /** Fixed loop goal for Learn lessons (e.g. 4 laps); null/omitted = infinite free loop. */
  targetCycles?: number | null;
  /** Optional adaptive tempo & roadmap target-BPM progression rule. */
  tempoGoal?: PracticeTempoGoal;
  mascotChoice?: MascotChoice;
  showMascot?: boolean;
  sheetBgColor?: string | null;
  useUniversalStickingNotation?: boolean;
  leftHanded?: boolean;
  /** Controlled hands visibility (for GameScreen). When omitted, WaitModeScreen manages local toggle. */
  handsActive?: boolean;
  handsAuto?: boolean;
  onToggleHands?: () => void;
  /** Fired once per completed loop pass (used by Drills to record progress). */
  onPassComplete?: (report: WaitPassReport) => void;
  /** Fired when a fixed-goal Learn mini-game finishes all target cycles. */
  onChallengeComplete?: (result: WaitChallengeProgress, bpm: number) => void;
  /** Consistency evolution feedback displayed on the Learn result summary card. */
  consistencyFeedback?: WaitResultConsistencyFeedback | null;
  /** Optional direct navigation to the next unlocked Learn lesson. */
  onNextLesson?: () => void;
  /** Profile-scoped practice preferences (metronome, play mode, start mode, listen/repeat, auto BPM, difficulty, view, sheet dock/flow). */
  practicePrefs?: Partial<ProfilePrefs>;
  /** Persists any changed practice preference immediately into the active profile. */
  onPatchPracticePrefs?: (patch: Partial<ProfilePrefs>) => void;
  onNoteStyle: (next: NoteStyle) => void;
  onBack: () => void;
  onEditInStudio?: () => void;
};

/**
 * Unified Practice / Learn ("Treinar / Aprender") mini-game screen built on top of the main game's
 * 2D highway + 5-line rolling staff renderers:
 * - Top: 2D rolling drum lanes (Hit Line fixed on left)
 * - Bottom: 5-line rolling percussion staff (pixel-locked 1:1 with the 2D lanes above)
 * - Pre-start briefing card with challenge rules, Junto/Livre, Contagem/1º toque, and BPM
 * - Compact Mini-Game HUD with lap progress, star-threshold accuracy meter, combo, and kids mascot.
 */
export function WaitModeScreen({
  passage,
  engine,
  colors,
  colored,
  initialEnabledPieces,
  initialMetronome,
  noteStyle,
  experienceMode = "adult",
  timingTolerance,
  theme,
  backLabel = translate("partitura_3"),
  warmup,
  targetCycles = null,
  tempoGoal,
  mascotChoice = "random",
  showMascot,
  sheetBgColor = null,
  useUniversalStickingNotation = true,
  leftHanded = false,
  handsActive,
  handsAuto = false,
  onToggleHands,
  onPassComplete,
  onChallengeComplete,
  consistencyFeedback = null,
  onNextLesson,
  practicePrefs,
  onPatchPracticePrefs,
  onNoteStyle,
  onBack,
  onEditInStudio,
}: Props) {
  const initialStartMode: PracticeStartMode = practicePrefs?.practiceStartMode
    ? practiceStartModeToWaitStartMode(practicePrefs.practiceStartMode)
    : readPracticeStartMode(browserPrefs);
  const initialChordMode: WaitChordMode = practicePrefs?.practicePlayMode
    ? practicePlayModeToChordMode(practicePrefs.practicePlayMode)
    : "together";
  const initialPracticeMetronome =
    practicePrefs?.practiceMetronomeEnabled ?? initialMetronome;
  const initialDifficulty: WaitDifficulty = practicePrefs?.practiceDifficulty ?? "full";
  const initialCallResponse = practicePrefs?.practiceListenRepeat ?? false;
  const initialAdaptiveTempo = practicePrefs?.practiceAutoBpm ?? false;
  const initialVisualMode: VisualMode = practicePrefs?.viewMode
    ? viewModeToVisualMode(practicePrefs.viewMode)
    : "melodics";
  const initialSheetDock: SheetDockPosition =
    practicePrefs?.sheetDock ?? readSheetDock(browserPrefs);
  const initialBottomSheetFlow: BottomSheetFlow =
    practicePrefs?.bottomSheetFlow ?? readBottomSheetFlow(browserPrefs);

  const [startMode, setStartModeState] = useState<PracticeStartMode>(() => initialStartMode);
  const audioSession = useAudioSession();
  const { locale: uiLocale } = useI18n();

  const activeHitWindowPreset =
    timingTolerance ?? defaultTimingToleranceForExperienceMode(experienceMode);

  const [wait] = useState(
    () =>
      new WaitModeEngine(passage, {
        enabledPieces: new Set(initialEnabledPieces),
        metronome: initialPracticeMetronome,
        chordMode: initialChordMode,
        difficulty: initialDifficulty,
        callResponse: initialCallResponse,
        startMode: initialStartMode,
        countInStyle: "classic",
        hitWindowPreset: activeHitWindowPreset,
        initialBriefing: true,
        targetCycles,
        minVelocity: engine.input.minVelocity,
        ghostMinVelocity: engine.input.ghostMinVelocity,
        judgeDifficulty: practicePrefs?.judgeDifficulty,
        ghostNotes: practicePrefs?.ghostNotes,
      }),
  );

  useEffect(() => {
    wait.setHitWindowPreset(activeHitWindowPreset);
  }, [activeHitWindowPreset, wait]);

  useEffect(() => {
    wait.setVelocityGates(engine.input.minVelocity, engine.input.ghostMinVelocity);
  }, [engine.input.minVelocity, engine.input.ghostMinVelocity, wait]);

  useEffect(() => {
    wait.setGhostPolicy(practicePrefs?.judgeDifficulty ?? "baqueta", practicePrefs?.ghostNotes ?? "auto");
  }, [practicePrefs?.ghostNotes, practicePrefs?.judgeDifficulty, wait]);

  const [snap, setSnap] = useState<WaitSnapshot>(() => wait.snapshot());
  const trainingWakeLockActive =
    snap.status === "playing" ||
    snap.status === "waiting" ||
    snap.status === "counting_in" ||
    snap.status === "armed";
  useWakeLock(trainingWakeLockActive);
  const [localHandsActive, setLocalHandsActive] = useState(true);
  const [flashPiece, setFlashPiece] = useState<PieceId | null>(null);
  const [mascotId] = useState(() => resolveMascotForSession(mascotChoice));
  const hasSongAudio = Boolean(passage.songAudioSpan && engine.stems.hasPlayableAudio());
  const [songAudioEnabled, setSongAudioEnabled] = useState(false);
  const songAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const songAudioGainRef = useRef<GainNode | null>(null);
  const songAudioPlayingRef = useRef(false);
  const songAudioBpmRef = useRef(0);

  const stopSongAudio = useCallback(() => {
    const src = songAudioSourceRef.current;
    const gain = songAudioGainRef.current;
    songAudioSourceRef.current = null;
    songAudioGainRef.current = null;
    songAudioPlayingRef.current = false;
    if (src) {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
      src.disconnect();
    }
    gain?.disconnect();
  }, []);

  const startSongAudioAtBeat = useCallback(
    (localBeat: number, bpm: number) => {
      stopSongAudio();
      const span = passage.songAudioSpan;
      if (!span || !songAudioEnabled) return;
      const ctx = engine.clock.ctx;
      const buffer = engine.stems.practiceBackingBuffer();
      if (!ctx || ctx.state !== "running" || !buffer) return;
      const totalPassageBeats = Math.max(0.25, passage.barCount * passage.beatsPerBar);
      const latencySec = engine.clock.latencyMs / 1000;
      const audioBeat = localBeat + (latencySec * bpm) / 60;
      const loopStart = Math.max(0, Math.min(buffer.duration - 0.05, span.startSec));
      const loopEnd = Math.max(loopStart + 0.05, Math.min(buffer.duration, span.endSec));
      const spanSec = loopEnd - loopStart;
      const rate = Math.max(0.25, Math.min(2, bpm / Math.max(30, span.baseBpm)));
      const delaySec = audioBeat < 0 ? (-audioBeat * 60) / Math.max(30, bpm) : 0;
      const wrappedBeat =
        audioBeat < 0
          ? 0
          : ((audioBeat % totalPassageBeats) + totalPassageBeats) % totalPassageBeats;
      const offset = loopStart + (wrappedBeat / totalPassageBeats) * spanSec;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.loopStart = loopStart;
        src.loopEnd = loopEnd;
        src.playbackRate.value = rate;
        const gain = ctx.createGain();
        gain.gain.value = 0.72;
        src.connect(gain);
        gain.connect(engine.clock.outputNode());
        src.start(ctx.currentTime + delaySec, Math.min(loopEnd - 0.01, Math.max(loopStart, offset)));
        songAudioSourceRef.current = src;
        songAudioGainRef.current = gain;
        songAudioPlayingRef.current = true;
        songAudioBpmRef.current = bpm;
      } catch {
        stopSongAudio();
      }
    },
    [engine.clock, engine.stems, passage.barCount, passage.beatsPerBar, passage.songAudioSpan, songAudioEnabled, stopSongAudio],
  );

  // Keep original song accompaniment (or guide drum audio fallback) cleanly synced to WaitMode state and BPM
  useEffect(() => {
    const useOriginalBacking =
      hasSongAudio &&
      songAudioEnabled &&
      snap.status === "playing" &&
      snap.callPhase !== "listen" &&
      snap.callPhase !== "pause";
    const useGuideFallback = !hasSongAudio && songAudioEnabled;
    wait.setGuideAudio(useGuideFallback);

    if (!useOriginalBacking) {
      if (songAudioPlayingRef.current) stopSongAudio();
      return;
    }
    if (!songAudioPlayingRef.current || songAudioBpmRef.current !== snap.bpm) {
      startSongAudioAtBeat(wait.playheadBeat, snap.bpm);
    }
  }, [hasSongAudio, snap.bpm, snap.callPhase, snap.status, songAudioEnabled, startSongAudioAtBeat, stopSongAudio, wait]);

  useEffect(() => () => stopSongAudio(), [stopSongAudio]);

  const resolvedTempoGoal = useMemo(
    () => resolvePracticeTempoGoal(passage.bpm, tempoGoal),
    [passage.bpm, tempoGoal],
  );
  const [adaptiveTempo, setAdaptiveTempo] = useState(initialAdaptiveTempo);
  const adaptiveTempoRef = useRef(initialAdaptiveTempo);
  const tempoStateRef = useRef<TempoState | null>(
    initialAdaptiveTempo ? seedAdaptiveTempo(resolvedTempoGoal, wait.bpm) : null,
  );
  const [tempoNotice, setTempoNotice] = useState<string | null>(null);
  const tempoNoticeTimerRef = useRef<number>(0);

  useEffect(() => {
    if (!initialAdaptiveTempo || !tempoStateRef.current) return;
    if (tempoStateRef.current.bpm !== wait.bpm) {
      wait.setBpm(tempoStateRef.current.bpm);
      setSnap(wait.snapshot());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showTempoNotice = useCallback((message: string) => {
    setTempoNotice(message);
    window.clearTimeout(tempoNoticeTimerRef.current);
    tempoNoticeTimerRef.current = window.setTimeout(() => setTempoNotice(null), 4500);
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(tempoNoticeTimerRef.current);
  }, []);

  const lastReportedPassRef = useRef(0);
  const reportedChallengeRef = useRef<WaitChallengeProgress | null>(null);
  const onPassCompleteRef = useRef(onPassComplete);
  const onChallengeCompleteRef = useRef(onChallengeComplete);
  useEffect(() => {
    onPassCompleteRef.current = onPassComplete;
    onChallengeCompleteRef.current = onChallengeComplete;
  }, [onPassComplete, onChallengeComplete]);

  useEffect(() => {
    const report = snap.lastPassReport;
    if (!report || report.passNumber <= lastReportedPassRef.current) return;
    lastReportedPassRef.current = report.passNumber;
    if (adaptiveTempoRef.current && tempoStateRef.current) {
      const decision = stepAdaptiveTempo(tempoStateRef.current, report.stars >= 2);
      tempoStateRef.current = decision.state;
      if (decision.state.bpm !== wait.bpm) {
        wait.setBpm(decision.state.bpm, engine.clock.ctx?.currentTime);
        setSnap(wait.snapshot());
      }
      showTempoNotice(decision.message);
    }
    onPassCompleteRef.current?.(report);
  }, [engine.clock, showTempoNotice, snap.completedPasses, snap.lastPassReport, wait]);

  useEffect(() => {
    const result = snap.challengeResult;
    if (!result || result === reportedChallengeRef.current) return;
    reportedChallengeRef.current = result;
    onChallengeCompleteRef.current?.(result, snap.bpm);
  }, [snap.challengeResult, snap.bpm]);

  const effectiveHandsActive = handsActive ?? localHandsActive;
  const handleToggleHands = onToggleHands ?? (() => setLocalHandsActive((prev) => !prev));
  const pendingFlashRef = useRef<{ piece: PieceId | null; expiresAtMs: number; dirty: boolean }>({
    piece: null,
    expiresAtMs: 0,
    dirty: false,
  });
  const pendingSnapDirtyRef = useRef(false);
  const dualStageRef = useRef<PlayStagePracticeHandle>(null);
  const screenRef = useRef<HTMLDivElement>(null);

  // Unified PlayStage visual mode, auxiliary sheet dock, and flow controls (persisted per profile)
  const [visualMode, setVisualMode] = useState<VisualMode>(() => initialVisualMode);
  const lastHighwayModeRef = useRef<"rockband" | "melodics">(
    initialVisualMode === "rockband" ? "rockband" : "melodics",
  );
  const [auxSheetWanted, setAuxSheetWanted] = useState(true);
  const [sheetDock, setSheetDockState] = useState<SheetDockPosition>(() => initialSheetDock);
  const [bottomSheetFlow, setBottomSheetFlowState] = useState<BottomSheetFlow>(
    () => initialBottomSheetFlow,
  );
  const [sheetForm, setSheetForm] = useState<SheetFormPref>("expanded");

  const handleModeChange = useCallback(
    (next: VisualMode) => {
      if (next !== "staff") lastHighwayModeRef.current = next;
      setVisualMode(next);
      onPatchPracticePrefs?.({ viewMode: visualModeToViewMode(next), visualMode: next });
    },
    [onPatchPracticePrefs],
  );

  const handleSheetDockChange = useCallback(
    (next: SheetDockPosition) => {
      setSheetDockState(next);
      writeSheetDock(browserPrefs, next);
      onPatchPracticePrefs?.({ sheetDock: next });
    },
    [onPatchPracticePrefs],
  );

  const handleBottomSheetFlowChange = useCallback(
    (next: BottomSheetFlow) => {
      setBottomSheetFlowState(next);
      writeBottomSheetFlow(browserPrefs, next);
      onPatchPracticePrefs?.({ bottomSheetFlow: next });
    },
    [onPatchPracticePrefs],
  );

  const budget = useViewportLayoutBudget(screenRef, {
    mode: visualMode,
    auxSheetWanted,
    sheetDock,
    mascotEnabled: false,
  });

  const handleToggleAuxSheet = useCallback(() => {
    if (visualMode === "staff") {
      setVisualMode(lastHighwayModeRef.current);
      return;
    }
    if (!budget.canShowAuxSheet) return;
    setAuxSheetWanted((prev) => !prev);
  }, [budget.canShowAuxSheet, visualMode]);

  const publishSnap = useCallback(() => {
    setSnap(wait.snapshot());
  }, [wait]);

  const latencySec = useCallback(() => engine.clock.latencyMs / 1000, [engine.clock]);

  const effectiveCtxTime = useCallback((): number | undefined => {
    const ctx = engine.clock.ctx;
    return ctx ? ctx.currentTime - engine.clock.latencyMs / 1000 : undefined;
  }, [engine.clock]);

  const nowSec = useCallback(() => engine.clock.ctx?.currentTime ?? 0, [engine.clock]);

  const queueFlash = useCallback((pieceId: PieceId) => {
    dualStageRef.current?.flashHit(pieceId);
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    pendingFlashRef.current = {
      piece: pieceId,
      expiresAtMs: nowMs + 130,
      dirty: true,
    };
  }, []);

  const handlePieceInput = useCallback(
    (pieceId: PieceId, velocity: number, source: InputSource = "pointer", callbackLagMs = 0) => {
      const ctx = engine.clock.ctx ?? engine.clock.ensure();
      if (source !== "midi") {
        if (ctx.state === "suspended" && (source === "pointer" || source === "keyboard")) {
          void engine.clock.resumeFromGesture();
        }
        if (engine.clock.hitSound) {
          const muteInternalPads =
            typeof engine.synth.isInternalPadMuted === "function"
              ? engine.synth.isInternalPadMuted()
              : typeof engine.synth.getMix === "function"
                ? engine.synth.getMix().muteInternalPads
                : false;
          if (shouldPlayHitSound(source, engine.clock.hitSound, muteInternalPads)) {
            if (typeof engine.synth.padHit === "function") {
              engine.synth.padHit(pieceId, ctx.currentTime, velocity);
            } else {
              engine.synth.hit(pieceId, ctx.currentTime, velocity);
            }
          }
        }
      }
      queueFlash(pieceId);
      const t = ctx.currentTime;
      const lagSec = sanitizeCallbackLagMs(callbackLagMs) / 1000;
      const effectiveT = t - engine.clock.latencyMs / 1000 - lagSec;
      const res = wait.registerHit(pieceId, velocity, effectiveT);
      if (hitTrace.isRecording()) {
        const waitPlaying =
          wait.status === "counting_in" ||
          wait.status === "armed" ||
          wait.status === "playing" ||
          wait.status === "waiting";
        const verdict =
          res.judgment === "poor"
            ? "bad"
            : res.judgment ?? (res.accepted ? null : "no_match");
        hitTrace.annotateJudgment({
          piece: pieceId,
          velocity,
          source,
          audioSec: effectiveT,
          effectiveBeat: wait.snapshot().continuousBeat,
          verdict,
          deltaMs: res.deltaMs,
          matchedNoteId: res.matchedInstanceId ?? res.matchedStepId,
          expectedAtBeat: wait.expectedPiecesForStep(res.matchedStepId),
          rejectReason: res.accepted ? null : (res.outOfWindowHint?.kind ?? "no_match"),
          isPlaying: waitPlaying,
        });
      }
      if (
        res.matchedStepId != null ||
        res.judgment != null ||
        res.outOfWindowHint != null ||
        wait.status === "armed"
      ) {
        pendingSnapDirtyRef.current = true;
      }
    },
    [engine.clock, engine.synth, queueFlash, wait],
  );

  // Intercept existing InputHub (Web MIDI + keyboard + gamepad + Alesis mapping + debounce + crosstalk)
  useEffect(() => {
    engine.input.setHitInterceptor(
      handlePieceInput,
      (piece) => wait.hasExpectedPieceInWindow(piece),
      () =>
        wait.status === "counting_in" ||
        wait.status === "armed" ||
        wait.status === "playing" ||
        wait.status === "waiting",
    );
    return () => {
      engine.input.setHitInterceptor(null);
      pendingFlashRef.current = { piece: null, expiresAtMs: 0, dirty: false };
      pendingSnapDirtyRef.current = false;
    };
  }, [engine.input, handlePieceInput, wait]);

  // Escape returns cleanly to the sheet / roadmap / drills list
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        onBack();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onBack]);

  // Unified AudioContext.currentTime + single requestAnimationFrame loop driving BOTH 2D & Staff canvases
  useEffect(() => {
    let frame = 0;
    let lastMs = performance.now();
    const tick = (nowMs: number) => {
      frame = requestAnimationFrame(tick);
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
      lastMs = nowMs;

      const status = wait.status;
      if (status === "playing" || status === "waiting" || status === "counting_in") {
        const ctx = engine.clock.ctx;
        if (ctx && ctx.state === "running") {
          const t = ctx.currentTime;
          const outLatencySec = engine.clock.latencyMs / 1000;
          const changed = wait.advance(t - outLatencySec);
          const clicks = wait.collectMetronomeClicks(t, METRONOME_LOOKAHEAD_SEC, outLatencySec);
          for (const click of clicks) {
            engine.synth.click(click.whenSec, click.accent);
          }
          const guideHits = wait.collectGuideHits(t, METRONOME_LOOKAHEAD_SEC, outLatencySec);
          for (const gh of guideHits) {
            engine.synth.hit(
              gh.piece,
              gh.whenSec,
              gh.vel,
              true,
              gh.flam ? { flam: true } : undefined,
            );
          }
          if (changed) pendingSnapDirtyRef.current = true;
        }
      }

      dualStageRef.current?.drawFrame(nowMs, dtSec);

      // Flush MIDI-queued HUD & flash updates once per animation frame (zero setState in onmidimessage)
      const pf = pendingFlashRef.current;
      if (pf.piece != null && pf.expiresAtMs > 0 && nowMs >= pf.expiresAtMs) {
        pf.piece = null;
        pf.expiresAtMs = 0;
        pf.dirty = true;
      }
      if (pf.dirty) {
        pf.dirty = false;
        setFlashPiece(pf.piece);
      }
      if (pendingSnapDirtyRef.current) {
        pendingSnapDirtyRef.current = false;
        setSnap(wait.snapshot());
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [engine.clock, engine.synth, wait]);

  const ensureAudioRunning = useCallback(async (): Promise<number | null> => {
    const ctx = engine.clock.ensure();
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return null;
      }
    }
    return ctx.currentTime;
  }, [engine.clock]);

  const startChallengeNow = useCallback(async () => {
    const t = await ensureAudioRunning();
    if (t == null) return;
    const lat = latencySec();
    lastReportedPassRef.current = 0;
    reportedChallengeRef.current = null;
    wait.beginFromBriefing(t - lat, lat);
    publishSnap();
  }, [ensureAudioRunning, latencySec, publishSnap, wait]);

  const handleStartChallenge = useCallback(() => {
    if (audioSession) {
      audioSession.runWithSessionSync(wait.bpm, () => {
        void startChallengeNow();
      });
      return;
    }
    void startChallengeNow();
  }, [audioSession, startChallengeNow, wait.bpm]);

  const startOrResumePlayNow = useCallback(async () => {
    const t = await ensureAudioRunning();
    if (t == null) return;
    const lat = latencySec();
    if (wait.status === "briefing" || wait.status === "finished") {
      lastReportedPassRef.current = 0;
      reportedChallengeRef.current = null;
      wait.beginFromBriefing(t - lat, lat);
    } else {
      wait.play(t - lat, lat);
    }
    publishSnap();
  }, [ensureAudioRunning, latencySec, publishSnap, wait]);

  const handleTogglePlay = useCallback(() => {
    if (
      wait.status === "playing" ||
      wait.status === "waiting" ||
      wait.status === "counting_in" ||
      wait.status === "armed"
    ) {
      wait.pause();
      publishSnap();
      return;
    }
    if (audioSession) {
      audioSession.runWithSessionSync(wait.bpm, () => {
        void startOrResumePlayNow();
      });
      return;
    }
    void startOrResumePlayNow();
  }, [audioSession, publishSnap, startOrResumePlayNow, wait]);

  const handleRestart = useCallback(() => {
    const wasRunning =
      wait.status === "playing" ||
      wait.status === "waiting" ||
      wait.status === "counting_in" ||
      wait.status === "armed";
    const t = engine.clock.ctx?.currentTime ?? nowSec();
    const lat = latencySec();
    lastReportedPassRef.current = 0;
    reportedChallengeRef.current = null;
    stopSongAudio();
    wait.restart(t - lat, wasRunning, lat);
    publishSnap();
  }, [engine.clock, latencySec, nowSec, publishSnap, stopSongAudio, wait]);

  const handleFinishFreeSession = useCallback(() => {
    wait.finishSession();
    publishSnap();
  }, [publishSnap, wait]);

  const handleBpmDelta = useCallback(
    (delta: number) => {
      wait.setBpm(wait.bpm + delta, effectiveCtxTime());
      if (adaptiveTempoRef.current && tempoStateRef.current) {
        tempoStateRef.current = syncAdaptiveTempoBpm(tempoStateRef.current, wait.bpm);
      }
      publishSnap();
    },
    [effectiveCtxTime, publishSnap, wait],
  );

  const handleBpmReset = useCallback(() => {
    wait.setBpm(resolvedTempoGoal.targetBpm, effectiveCtxTime());
    if (adaptiveTempoRef.current && tempoStateRef.current) {
      tempoStateRef.current = syncAdaptiveTempoBpm(tempoStateRef.current, wait.bpm);
    }
    publishSnap();
  }, [effectiveCtxTime, publishSnap, resolvedTempoGoal.targetBpm, wait]);

  const handleToggleSongAudio = useCallback(async () => {
    const next = !songAudioEnabled;
    if (next) {
      await ensureAudioRunning();
    } else {
      stopSongAudio();
    }
    setSongAudioEnabled(next);
    if (!hasSongAudio) {
      wait.setGuideAudio(next);
      publishSnap();
    }
  }, [ensureAudioRunning, hasSongAudio, publishSnap, songAudioEnabled, stopSongAudio, wait]);

  const handleToggleCallResponse = useCallback(() => {
    const next = !wait.callResponse;
    wait.setCallResponse(next, effectiveCtxTime());
    onPatchPracticePrefs?.({ practiceListenRepeat: next });
    publishSnap();
  }, [effectiveCtxTime, onPatchPracticePrefs, publishSnap, wait]);

  const handleCallResponsePause = useCallback(
    (next: CallResponsePauseId) => {
      wait.setCallResponsePause(next, effectiveCtxTime());
      publishSnap();
    },
    [effectiveCtxTime, publishSnap, wait],
  );

  const handleToggleAdaptiveTempo = useCallback(() => {
    const next = !adaptiveTempoRef.current;
    adaptiveTempoRef.current = next;
    setAdaptiveTempo(next);
    onPatchPracticePrefs?.({ practiceAutoBpm: next });
    if (next) {
      const seeded = seedAdaptiveTempo(resolvedTempoGoal, wait.bpm);
      tempoStateRef.current = seeded;
      if (seeded.bpm !== wait.bpm) {
        wait.setBpm(seeded.bpm, effectiveCtxTime());
      }
      showTempoNotice(
        seeded.bpm < resolvedTempoGoal.targetBpm
          ? translate("bpm_auto_bpm", { v0: seeded.bpm, v1: resolvedTempoGoal.targetBpm })
          : translate("bpm_auto_ativo_bpm", { v0: seeded.bpm }),
      );
      publishSnap();
    } else {
      tempoStateRef.current = null;
      setTempoNotice(null);
    }
  }, [effectiveCtxTime, onPatchPracticePrefs, publishSnap, resolvedTempoGoal, showTempoNotice, wait]);

  const handleRetryAtTargetBpm = useCallback(async () => {
    const t = await ensureAudioRunning();
    if (t == null) return;
    const lat = latencySec();
    adaptiveTempoRef.current = false;
    setAdaptiveTempo(false);
    tempoStateRef.current = null;
    setTempoNotice(null);
    wait.setBpm(resolvedTempoGoal.targetBpm, t - lat);
    lastReportedPassRef.current = 0;
    reportedChallengeRef.current = null;
    wait.beginFromBriefing(t - lat, lat);
    publishSnap();
  }, [ensureAudioRunning, latencySec, publishSnap, resolvedTempoGoal.targetBpm, wait]);

  const handleToggleMetronome = useCallback(() => {
    const next = !wait.metronome;
    wait.setMetronome(next);
    onPatchPracticePrefs?.({ practiceMetronomeEnabled: next });
    publishSnap();
  }, [onPatchPracticePrefs, publishSnap, wait]);

  const handleDifficulty = useCallback(
    (next: WaitDifficulty) => {
      wait.setDifficulty(next, effectiveCtxTime());
      onPatchPracticePrefs?.({ practiceDifficulty: next });
      publishSnap();
    },
    [effectiveCtxTime, onPatchPracticePrefs, publishSnap, wait],
  );

  const handleChordMode = useCallback(
    (next: WaitChordMode) => {
      wait.setChordMode(next, effectiveCtxTime());
      onPatchPracticePrefs?.({ practicePlayMode: chordModeToPracticePlayMode(next) });
      publishSnap();
    },
    [effectiveCtxTime, onPatchPracticePrefs, publishSnap, wait],
  );

  const handleStartMode = useCallback(
    (next: PracticeStartMode) => {
      setStartModeState(next);
      writePracticeStartMode(browserPrefs, next);
      wait.setStartMode(next, effectiveCtxTime());
      onPatchPracticePrefs?.({ practiceStartMode: waitStartModeToPracticeStartMode(next) });
      publishSnap();
    },
    [effectiveCtxTime, onPatchPracticePrefs, publishSnap, wait],
  );

  const handleTogglePiece = useCallback(
    (piece: PieceId) => {
      const next = !wait.isPieceEnabled(piece);
      wait.setPieceEnabled(piece, next, effectiveCtxTime());
      if (next) engine.synth.hit(piece, null, 95);
      else engine.synth.muteClick();
      publishSnap();
    },
    [effectiveCtxTime, engine.synth, publishSnap, wait],
  );

  const barRangeLabel = useMemo(() => formatBarRangeLabel(passage), [passage, uiLocale]);
  // Highest-pitched pieces at top, kick at bottom (natural drum reading order, synced with 2D lanes)
  const rows = useMemo(() => [...wait.piecesInPassage].reverse(), [wait.piecesInPassage]);

  // Live auto-sticking lookup when user toggles the Hands icon on an imported song without resetting playback
  const autoHandsByKey = useMemo(() => {
    if (!handsAuto || !effectiveHandsActive) return null;
    const inferred = inferAutoSticking(
      passage.notes.map((n) => ({
        bar: n.bar,
        t: n.beatInBar,
        piece: n.piece,
        vel: n.vel,
        hand: n.hand,
        graceHand: n.graceHand,
      })),
      { bpm: passage.bpm, beatsPerBar: passage.beatsPerBar },
    );
    const map = new Map<string, { hand: Hand; origin: StickingOrigin }>();
    for (const n of inferred) {
      if (!n.hand || isFootPiece(n.piece)) continue;
      const absBeat = n.bar * passage.beatsPerBar + n.t;
      const key = `${Math.round(absBeat * 24)}:${n.piece}`;
      map.set(key, { hand: n.hand, origin: n.stickingOrigin ?? "auto" });
    }
    return map;
  }, [handsAuto, effectiveHandsActive, passage]);

  const resolveStepNoteHand = useCallback(
    (
      absBeat: number,
      piece: PieceId,
      fallbackHand?: Hand,
      fallbackOrigin?: StickingOrigin,
    ): { hand?: Hand; origin?: StickingOrigin } => {
      if (!effectiveHandsActive || isFootPiece(piece)) return {};
      if (fallbackHand != null && fallbackOrigin !== "auto") {
        return { hand: fallbackHand, origin: "explicit" as StickingOrigin };
      }
      if (autoHandsByKey) {
        const key = `${Math.round(absBeat * 24)}:${piece}`;
        const hit = autoHandsByKey.get(key);
        if (hit) return hit;
      }
      if (!handsAuto && fallbackHand != null) {
        return { hand: fallbackHand, origin: fallbackOrigin ?? ("explicit" as StickingOrigin) };
      }
      return {};
    },
    [autoHandsByKey, effectiveHandsActive, handsAuto],
  );

  const mood = useMascotMood({
    songKey: `${passage.title}|${passage.sourceStartBar}-${passage.sourceEndBar}`,
    perfect: snap.challenge.perfect,
    good: snap.challenge.good,
    poor: snap.challenge.poor,
    miss: snap.challenge.miss,
    songTimeSec: Math.max(0, snap.continuousBeat * (60 / Math.max(30, snap.bpm))),
  });
  const themeDef = getThemeById(theme);
  const bpmBlockedTarget = !canAdvanceRoadmapAtBpm(snap.bpm, resolvedTempoGoal)
    ? resolvedTempoGoal.targetBpm
    : null;
  const stageContext = targetCycles != null ? "learn" : "practice";
  const practiceScore = useMemo(() => {
    const score = passageToPlayScore(passage, resolveStepNoteHand);
    if (!ghostsAreHidden(practicePrefs?.ghostNotes ?? "auto")) return score;
    return { ...score, notes: score.notes.filter((note) => note.dynamic !== "ghost") };
  }, [passage, practicePrefs?.ghostNotes, resolveStepNoteHand]);
  const practiceSheetClock = useMemo(
    () => createPracticeSheetClock(wait, passage),
    [passage, wait],
  );
  const enabledPieceList = useMemo(
    () => rows.filter((piece) => wait.isPieceEnabled(piece)),
    [rows, snap.revision, wait],
  );
  const hasRealPracticeHits =
    snap.challenge.perfect + snap.challenge.good + snap.challenge.poor > 0;
  const practiceDeltaText =
    hasRealPracticeHits && snap.lastJudgment !== "miss"
      ? formatDeltaMs(snap.lastDeltaMs)
      : "Δ —";
  const [jWord, jClass] = judgmentText(snap.lastJudgment);
  const practiceFeedback = hudFeedback({
    judgment: jWord,
    judgmentClass: jClass,
    pro: experienceMode !== "kids",
    experienceMode,
    theme,
    msText: practiceDeltaText,
  });
  const scoreOpen = budget.visiblePane !== "highway";

  return (
    <div
      ref={screenRef}
      className="wm-screen is-rolling is-dual"
      data-theme={themeDef.id}
      data-theme-category={themeDef.category}
      data-color-scheme={themeDef.colorScheme}
      data-experience-mode={experienceMode}
      data-status={snap.status}
      data-call-phase={snap.callPhase}
      data-screen="wait-mode"
      style={{ "--wait-gutter": `${WAIT_GUTTER_PX}px` } as React.CSSProperties}
    >
      {/* Clean gameplay backdrop only (zero buntings/flags behind the toolbar) */}
      <ThemeBackdrop
        theme={themeDef}
        variant="gameplay"
        quiet={snap.status === "playing"}
        fixed
      />

      <WaitModeHeader
        title={passage.title}
        barRangeLabel={barRangeLabel}
        backLabel={backLabel}
        warmup={warmup}
        handsActive={effectiveHandsActive}
        handsAuto={handsAuto}
        onToggleHands={handleToggleHands}
        status={snap.status}
        bpm={snap.bpm}
        targetBpm={resolvedTempoGoal.targetBpm}
        requireTargetToAdvance={resolvedTempoGoal.requireTargetToAdvance}
        metronome={snap.metronome}
        hasSongAudio={hasSongAudio}
        songAudioEnabled={songAudioEnabled}
        onToggleSongAudio={() => void handleToggleSongAudio()}
        callResponse={snap.callResponse}
        callResponsePause={snap.callResponsePause}
        adaptiveTempo={adaptiveTempo}
        difficulty={snap.difficulty}
        chordMode={snap.chordMode}
        startMode={startMode}
        experienceMode={experienceMode}
        theme={theme}
        onBack={onBack}
        onTogglePlay={() => void handleTogglePlay()}
        onRestart={handleRestart}
        onBpmDelta={handleBpmDelta}
        onBpmReset={handleBpmReset}
        onToggleMetronome={handleToggleMetronome}
        onToggleCallResponse={handleToggleCallResponse}
        onCallResponsePause={handleCallResponsePause}
        onToggleAdaptiveTempo={handleToggleAdaptiveTempo}
        onDifficulty={handleDifficulty}
        onChordMode={handleChordMode}
        onStartMode={handleStartMode}
        onEditInStudio={onEditInStudio}
        onPauseForResync={() => {
          wait.pause();
          stopSongAudio();
          publishSnap();
        }}
      />

      {/* P0: Unified Reusable PlayStage (3D / 2D / Dedicated Partitura + Bottom/Side Auxiliary Sheet) */}
      <main className="wm-main wm-dual-main" aria-label={translate("palco_unificado_de_treino")}>
        <PlayStage
          ref={dualStageRef}
          context={stageContext}
          experienceMode={experienceMode}
          theme={theme}
          performanceMode={practicePrefs?.performanceMode ?? "auto"}
          sheetBgColor={sheetBgColor}
          budget={budget}
          stageTourId="train-stage"
          telemetry={{
            title: passage.title,
            subtitle: barRangeLabel,
            combo: snap.challenge.combo,
            accuracy: snap.challenge.accuracy,
            judgedCount: snap.challenge.judgedSteps,
            perfect: snap.challenge.perfect,
            good: snap.challenge.good,
            miss: snap.challenge.miss,
            msText: practiceDeltaText,
          }}
          progressSlot={
            <WaitMiniGameHud
              status={snap.status}
              cycleIndex={snap.cycleIndex}
              challenge={snap.challenge}
              callPhase={snap.callPhase}
              callPauseBeatsLeft={snap.callPauseBeatsLeft}
              callNextTurn={snap.callNextTurn}
              tempoNotice={tempoNotice}
              experienceMode={experienceMode}
              mascotId={mascotId}
              mascotExpression={mood.expression}
              showMascot={showMascot}
              hideCombo
              onFinishFreeSession={handleFinishFreeSession}
            />
          }
          viewControls={{
            mode: visualMode,
            onMode: handleModeChange,
            noteStyle,
            onNoteStyle,
            sheetDock,
            onSheetDock: handleSheetDockChange,
            bottomSheetFlow,
            onBottomSheetFlow: handleBottomSheetFlowChange,
            sheetForm,
            onSheetForm: setSheetForm,
            auxSheetOpen: scoreOpen,
            showAuxSheetToggle: budget.showAuxSheetToggle,
            auxSheetLabel: scoreOpen ? translate("ocultar_partitura") : translate("mostrar_partitura"),
            onToggleAuxSheet: handleToggleAuxSheet,
          }}
          lanes={rows}
          activePieces={enabledPieceList}
          flashPiece={flashPiece}
          colors={colors}
          coloredNotes={colored}
          onPadHit={(piece) => handlePieceInput(piece, 110, "pointer")}
          onTogglePiece={handleTogglePiece}
          sheetScore={practiceScore}
          sheetClock={practiceSheetClock}
          sheetLooping={true}
          showSticking={effectiveHandsActive}
          useUniversalStickingNotation={useUniversalStickingNotation}
          leftHanded={leftHanded}
          practiceEngine={wait}
          practicePassage={passage}
          practiceResolveNoteHand={resolveStepNoteHand}
          practiceOverlay={{
            status: snap.status,
            callPhase: snap.callPhase,
            callPauseBeatsLeft: snap.callPauseBeatsLeft,
            callNextTurn: snap.callNextTurn,
            countInLabel: snap.countInLabel,
            armedPieces: snap.status === "armed" ? snap.armedPieces : [],
            armedWrongPiece: snap.armedWrongPiece,
            armedHintSeq: snap.armedHintSeq,
            pendingPieces: snap.pendingPieces,
            lastJudgmentWord: practiceFeedback.word,
            lastJudgmentTone: practiceFeedback.tone,
            lastJudgmentOffset: practiceFeedback.offset,
            judgmentSeq: snap.judgmentSeq,
            outOfWindowHint: snap.lastOutOfWindowHint,
          }}
          stageOverlay={
            <>
              {snap.status === "briefing" ? (
                <WaitBriefingCard
                  title={passage.title}
                  barRangeLabel={barRangeLabel}
                  barCount={passage.barCount}
                  targetCycles={targetCycles}
                  bpm={snap.bpm}
                  targetBpm={resolvedTempoGoal.targetBpm}
                  requireTargetToAdvance={resolvedTempoGoal.requireTargetToAdvance}
                  chordMode={snap.chordMode}
                  startMode={startMode}
                  callResponse={snap.callResponse}
                  callResponsePause={snap.callResponsePause}
                  adaptiveTempo={adaptiveTempo}
                  experienceMode={experienceMode}
                  mascotId={mascotId}
                  onChordMode={handleChordMode}
                  onStartMode={handleStartMode}
                  onToggleCallResponse={handleToggleCallResponse}
                  onCallResponsePause={handleCallResponsePause}
                  onToggleAdaptiveTempo={handleToggleAdaptiveTempo}
                  onBpmDelta={handleBpmDelta}
                  onStart={() => void handleStartChallenge()}
                />
              ) : null}

              {snap.status === "finished" && snap.challengeResult ? (
                <WaitResultCard
                  title={passage.title}
                  result={snap.challengeResult}
                  completedBpm={snap.bpm}
                  bpmBlockedTarget={bpmBlockedTarget}
                  experienceMode={experienceMode}
                  mascotId={mascotId}
                  consistency={bpmBlockedTarget == null ? consistencyFeedback : null}
                  onReplay={() => void handleStartChallenge()}
                  onRetryAtTargetBpm={
                    bpmBlockedTarget != null ? () => void handleRetryAtTargetBpm() : undefined
                  }
                  onNextLesson={bpmBlockedTarget == null ? onNextLesson : undefined}
                  onBack={onBack}
                  backLabel={backLabel}
                />
              ) : null}
            </>
          }
        />
      </main>
    </div>
  );
}
