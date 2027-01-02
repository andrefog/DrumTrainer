import { useI18n } from "../../i18n/I18nProvider";
import { translate } from "../../i18n/runtime";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MutableRefObject,
  type ReactNode,
  type RefObject,
} from "react";
import { formatDeltaMs } from "../../engine/hud";
import type { WaitModeEngine } from "../../engine/waitMode";
import type { WaitPassage } from "../../engine/waitPassage";
import type { ViewportLayoutBudget } from "../../layout/viewportBudget";
import type { BarSelection, TwoTapMarkState } from "../../notation/sheetSelection";
import { DEFAULT_COLORS, type PieceColors } from "../../pieces/colors";
import { PIECES } from "../../pieces/mapping";
import type { BottomSheetFlow, SheetFormPref } from "../../prefs/uiPrefs";
import {
  animateArcadePads,
  buildArcadePadGeometry,
  getHighwayMetrics,
  type ArcadePadGeometry,
  type PadSvgRefs,
} from "../../render/arcadePads";
import { resolveCanvasDpr, type CanvasPerformanceMode } from "../../render/canvasPerformance";
import { FloorMagicController } from "../../render/floorMagic";
import { LANE_ORDER, foldOpenHihat } from "../../render/laneLayout";
import { drawMelodics } from "../../render/melodics";
import { melodicsHitX } from "../../render/missedNote";
import { drawRockBand } from "../../render/rockBand";
import { getThemeById, resolveCustomSheetPaper, type ExperienceMode, type ThemeId } from "../../theme/themes";
import type { PieceId, RuntimeNote, Score } from "../../types/score";
import { DrumPieceIcon } from "../DrumPieceIcon";
import { PerspectiveArcadePadsSvg } from "../PerspectiveArcadePadsSvg";
import { PieceFooter } from "../PieceFooter";
import { SheetView } from "../SheetView";
import { PagedStaffIcon, RollingStaffIcon, StaffPanelIcon } from "../toolIcons";
import { PlayStageHud } from "./PlayStageHud";
import {
  buildPracticePaint,
  buildPracticeRuntimeNotes,
  type PracticeHandResolver,
} from "./practiceBridge";
import {
  resolvePlayStageCapabilities,
  type PlayStageContext,
  type PlayStagePracticeOverlay,
  type PlayStageTelemetry,
  type PlayStageViewControls,
} from "./types";
import "./playStage.css";

export type PlayStagePracticeHandle = {
  drawFrame: (nowMs: number, dtSec: number) => void;
  flashHit: (piece: PieceId) => void;
};

type SheetClock = {
  currentBeat(): number;
  effectiveBeat?(): number;
  projectedBeat?(): number;
  projectedEffectiveBeat?(): number;
  beatsPerBar: number;
  silentBeforeBeat?: number | null;
};

export type PlayStageProps = {
  context: PlayStageContext;
  experienceMode: ExperienceMode;
  theme: ThemeId;
  /** Canvas DPR performance mode for Practice/Learn canvases ("auto" defaults to 1× on Android/touch). */
  performanceMode?: CanvasPerformanceMode;
  sheetBgColor?: string | null;
  budget: ViewportLayoutBudget;
  viewControls: PlayStageViewControls;
  telemetry?: PlayStageTelemetry;
  /** Visible lanes in canonical order (for Game: visibleLanes; for Practice/Learn: active exercise pieces). */
  lanes: readonly PieceId[];
  activePieces: readonly PieceId[];
  flashPiece: PieceId | null;
  colors: PieceColors;
  coloredNotes: boolean;
  onPadHit: (piece: PieceId) => void;
  onTogglePiece: (piece: PieceId) => void;
  onEnableAllPieces?: () => void;

  /** SheetView data & callbacks (used for Dedicated `staff` and Auxiliary `side`/`bottom` sheet). */
  sheetScore: Score | null;
  sheetClock: SheetClock;
  sheetLooping: boolean;
  selection?: BarSelection | null;
  showSticking?: boolean;
  useUniversalStickingNotation?: boolean;
  leftHanded?: boolean;
  /** Game-only range/train controls (ignored automatically when `context !== "game"` or `sheetDock === "bottom"`). */
  trainDisabled?: boolean;
  trainTooltip?: string;
  trainRangeLabel?: string | null;
  onTrain?: () => void;
  onClearSelection?: () => void;
  markMode?: TwoTapMarkState;
  onMarkModeChange?: (next: TwoTapMarkState) => void;
  onEditInStudio?: () => void;
  onSelectBars?: (start: number, end: number) => void;
  onSeekBar?: (bar: number, keepSelection?: boolean, beatInBar?: number) => void;

  /** Game-context canvas/host refs wired directly to `GameEngine.render`. */
  gameCanvasRef?: RefObject<HTMLCanvasElement | null>;
  fgCanvasRef?: RefObject<HTMLCanvasElement | null>;
  skyCanvasRef?: RefObject<HTMLCanvasElement | null>;
  upperCanvasRef?: RefObject<HTMLCanvasElement | null>;
  stageWrapRef?: RefObject<HTMLDivElement | null>;
  stageSplitRef?: RefObject<HTMLDivElement | null>;
  padRefsMap?: MutableRefObject<Partial<Record<PieceId, PadSvgRefs>>>;
  hasAnimatedSky?: boolean;
  /** Optional stage size reporter so GameScreen can compute PerspectiveMascotHud geometry. */
  onStageSizeChange?: (size: { width: number; height: number; offsetLeft: number }) => void;
  /** Game-context overlay elements rendered inside `.highway-stage` / `.highway-pane`. */
  gameStageOverlay?: ReactNode;
  gamePaneOverlay?: ReactNode;

  /** Practice/Learn engine bindings rendered through the exact same 3D/2D `drawRockBand`/`drawMelodics` renderers. */
  practiceEngine?: WaitModeEngine;
  practicePassage?: WaitPassage;
  practiceResolveNoteHand?: PracticeHandResolver;
  practiceOverlay?: PlayStagePracticeOverlay;

  /** Optional slot for Practice/Learn lap & star progress strip inside the top PlayStage HUD. */
  progressSlot?: ReactNode;
  /** Optional full-stage overlay slot (e.g. WaitBriefingCard / WaitResultCard). */
  stageOverlay?: ReactNode;
  /** Optional `data-tour` attribute on the stage root (e.g. `"train-stage"`). */
  stageTourId?: string;
  /** Attach `data-tour="game-combo-hud"` on the unified HUD telemetry block when mascot HUD is hidden. */
  comboTourTarget?: boolean;
};

/**
 * Single reusable, declarative Play Area shared across Game (`"game"`), Practice (`"practice"`),
 * and Learn (`"learn"`):
 * - Unified internal top HUD (`PlayStageHud`): left telemetry + optional lap/stars bar,
 *   right `NoteStyleSwitch` + `3D | 2D | Partitura` + Auxiliary Sheet toggle.
 * - Identical 3D (`drawRockBand` + `PerspectiveArcadePadsSvg`), 2D (`drawMelodics` + `LaneRail`),
 *   Dedicated Partitura (`SheetView`), and Auxiliary Sheet (`bottom` rolling/paged or `side`).
 * - Strict capability gating: `Marcar` / `Treinar` render ONLY in `"game"` + `side`/`staff`,
 *   never in `bottom` and never in `"practice"` / `"learn"`.
 */
export const PlayStage = forwardRef<PlayStagePracticeHandle, PlayStageProps>(function PlayStage(
  {
    context,
    experienceMode,
    theme,
    performanceMode = "auto",
    sheetBgColor = null,
    budget,
    viewControls,
    telemetry,
    lanes,
    activePieces,
    flashPiece,
    colors,
    coloredNotes,
    onPadHit,
    onTogglePiece,
    onEnableAllPieces,
    sheetScore,
    sheetClock,
    sheetLooping,
    selection = null,
    showSticking = true,
    useUniversalStickingNotation = true,
    leftHanded = false,
    trainDisabled,
    trainTooltip,
    trainRangeLabel = null,
    onTrain,
    onClearSelection,
    markMode,
    onMarkModeChange,
    onEditInStudio,
    onSelectBars,
    onSeekBar,
    gameCanvasRef,
    fgCanvasRef,
    skyCanvasRef,
    upperCanvasRef,
    stageWrapRef: externalStageWrapRef,
    stageSplitRef: externalStageSplitRef,
    padRefsMap: externalPadRefsMap,
    hasAnimatedSky = false,
    onStageSizeChange,
    gameStageOverlay,
    gamePaneOverlay,
    practiceEngine,
    practicePassage,
    practiceResolveNoteHand,
    practiceOverlay,
    progressSlot,
    stageOverlay,
    stageTourId,
    comboTourTarget = false,
  },
  ref,
) {
  const {
    mode,
    noteStyle,
    sheetDock,
    onSheetDock,
    bottomSheetFlow,
    onBottomSheetFlow,
    sheetForm,
    onSheetForm,
    onToggleAuxSheet,
  } = viewControls;

  const { locale } = useI18n();
  const isGame = context === "game";
  const capabilities = useMemo(
    () => resolvePlayStageCapabilities(context, sheetDock, mode),
    [context, sheetDock, mode],
  );

  const internalBgRef = useRef<HTMLCanvasElement>(null);
  const internalFgRef = useRef<HTMLCanvasElement>(null);
  const internalStageWrapRef = useRef<HTMLDivElement>(null);
  const internalStageSplitRef = useRef<HTMLDivElement>(null);
  const internalPadRefsMap = useRef<Partial<Record<PieceId, PadSvgRefs>>>({});

  const bgCanvasRef = gameCanvasRef ?? internalBgRef;
  const fgRef = fgCanvasRef ?? internalFgRef;
  const stageWrapRef = externalStageWrapRef ?? internalStageWrapRef;
  const stageSplitRef = externalStageSplitRef ?? internalStageSplitRef;
  const padRefsMap = externalPadRefsMap ?? internalPadRefsMap;

  const [stageSize, setStageSize] = useState<{ width: number; height: number; offsetLeft: number }>({
    width: 0,
    height: 0,
    offsetLeft: 0,
  });

  const foldedLanes = useMemo(() => foldOpenHihat(lanes), [lanes]);
  const enabledSet = useMemo(() => new Set<PieceId>(activePieces), [activePieces]);
  const visible = budget.visiblePane;
  const sheetInBottom = visible === "both" && mode !== "staff" && sheetDock === "bottom";

  const lastReportedSizeRef = useRef<{ width: number; height: number; offsetLeft: number } | null>(null);
  const practiceDprRef = useRef(1);

  // Measure highway stage dimensions outside rAF (for 3D SVG pads, 2D bottom hit-line alignment, and Practice canvases)
  useEffect(() => {
    const wrap = stageWrapRef.current;
    if (!wrap) return;
    const measure = () => {
      const width = wrap.clientWidth;
      const height = wrap.clientHeight;
      const offsetLeft = wrap.offsetLeft;
      setStageSize((prev) => {
        if (prev.width === width && prev.height === height && prev.offsetLeft === offsetLeft) {
          return prev;
        }
        return { width, height, offsetLeft };
      });
      const prevReported = lastReportedSizeRef.current;
      if (
        !prevReported ||
        prevReported.width !== width ||
        prevReported.height !== height ||
        prevReported.offsetLeft !== offsetLeft
      ) {
        lastReportedSizeRef.current = { width, height, offsetLeft };
        onStageSizeChange?.({ width, height, offsetLeft });
      }

      // Keep Practice/Learn canvases crisp while respecting the Android/tablet DPR ceiling
      if (!isGame && width >= 2 && height >= 2) {
        const dpr = resolveCanvasDpr(performanceMode, window.devicePixelRatio || 1);
        practiceDprRef.current = dpr;
        const bw = Math.max(1, Math.floor(width * dpr));
        const bh = Math.max(1, Math.floor(height * dpr));
        for (const canvas of [bgCanvasRef.current, fgRef.current]) {
          if (!canvas) continue;
          if (canvas.width !== bw || canvas.height !== bh) {
            canvas.width = bw;
            canvas.height = bh;
          }
          canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [bgCanvasRef, fgRef, isGame, mode, onStageSizeChange, performanceMode, sheetDock, stageWrapRef, visible]);

  const padGeometries = useMemo<ArcadePadGeometry[]>(() => {
    if (mode !== "rockband" || stageSize.width <= 0 || stageSize.height <= 0 || foldedLanes.length === 0) {
      return [];
    }
    const metrics = getHighwayMetrics(stageSize.width, stageSize.height, foldedLanes.length);
    return foldedLanes.map((pieceId, idx) =>
      buildArcadePadGeometry(metrics, pieceId, idx, foldedLanes.length),
    );
  }, [foldedLanes, mode, stageSize.height, stageSize.width]);

  // --- Practice / Learn 60fps Canvas Loop (reusing drawRockBand 3D & drawMelodics 2D directly!) ---
  const practiceMagicRef = useRef<FloorMagicController | null>(null);
  const practiceNotesScratchRef = useRef<RuntimeNote[]>([]);
  const practiceFlashesRef = useRef<Partial<Record<PieceId, number>>>({});
  const practiceHitTimesRef = useRef<Partial<Record<PieceId, number>>>({});
  const practicePressedRef = useRef<Partial<Record<PieceId, boolean>>>({});

  const resolveThemedDef = () => {
    const base = getThemeById(theme);
    const custom = resolveCustomSheetPaper(sheetBgColor);
    if (!custom) return base;
    return {
      ...base,
      staff: {
        ...base.staff,
        paperBg: custom.bg,
        lineColor: custom.line,
        barLineColor: custom.line,
        noteheadColor: custom.ink,
      },
    };
  };

  const practiceConfigRef = useRef({
    mode,
    practiceEngine,
    practicePassage,
    practiceResolveNoteHand,
    sheetScore,
    lanes: foldedLanes,
    colors,
    coloredNotes,
    enabledSet,
    noteStyle,
    experienceMode,
    themeDef: resolveThemedDef(),
    showSticking,
    useUniversalStickingNotation,
    leftHanded,
    padGeometries,
    stageSize,
  });

  useLayoutEffect(() => {
    practiceConfigRef.current = {
      mode,
      practiceEngine,
      practicePassage,
      practiceResolveNoteHand,
      sheetScore,
      lanes: foldedLanes,
      colors,
      coloredNotes,
      enabledSet,
      noteStyle,
      experienceMode,
      themeDef: resolveThemedDef(),
      showSticking,
      useUniversalStickingNotation,
      leftHanded,
      padGeometries,
      stageSize,
    };
  });

  const drawPracticeNow = (nowMs: number, dtSec: number) => {
    if (isGame) return;
    const cfg = practiceConfigRef.current;
    const wait = cfg.practiceEngine;
    const passage = cfg.practicePassage;
    if (!wait || !passage || cfg.mode === "staff") return;
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgRef.current;
    const w = cfg.stageSize.width;
    const h = cfg.stageSize.height;
    if (!bgCanvas || w < 2 || h < 2) return;
    const bgCtx = bgCanvas.getContext("2d");
    const fgCtx = fgCanvas?.getContext("2d") ?? bgCtx;
    if (!bgCtx || !fgCtx) return;

    // Decay per-piece visual flashes allocation-free
    const flashes = practiceFlashesRef.current;
    for (let i = 0; i < cfg.lanes.length; i++) {
      const id = cfg.lanes[i]!;
      const cur = flashes[id];
      if (cur != null && cur > 0) {
        flashes[id] = Math.max(0, cur - dtSec * 4.8);
      }
    }

    if (fgCanvas && fgCtx !== bgCtx) {
      fgCtx.clearRect(0, 0, w, h);
    }

    if (cfg.mode === "rockband" && cfg.padGeometries.length > 0) {
      animateArcadePads(
        nowMs,
        cfg.padGeometries,
        padRefsMap.current,
        practicePressedRef.current,
        practiceHitTimesRef.current,
      );
    }

    const safeBpm = Math.max(30, wait.bpm || passage.bpm || 100);
    const secPerBeat = 60 / safeBpm;
    const visibleBeats = cfg.mode === "rockband" ? 5.2 : Math.max(4, Math.min(9, (w - 140) / 95));
    const lookaheadSec = (visibleBeats + 1.5) * secPerBeat;
    const pastSec = 1.6 * secPerBeat;
    const win = wait.getRollingWindow(lookaheadSec, pastSec);
    const notes = buildPracticeRuntimeNotes(
      win,
      safeBpm,
      passage.beatsPerBar,
      cfg.practiceResolveNoteHand,
      practiceNotesScratchRef.current,
    );

    if (!practiceMagicRef.current) {
      practiceMagicRef.current = new FloorMagicController();
    }

    const activeScore: Score = cfg.sheetScore ?? {
      version: 1,
      title: passage.title,
      bpm: safeBpm,
      timeSignature: [passage.beatsPerBar, passage.beatUnit || 4],
      audio: { drums: null, backing: null },
      sections: [],
      notes: [],
    };

    const paint = buildPracticePaint({
      bgCtx,
      fgCtx,
      w,
      h,
      dpr: practiceDprRef.current,
      nowMs,
      dtSec: Math.min(0.05, Math.max(0.001, dtSec || 1 / 60)),
      beat: win.continuousTimeSec * (safeBpm / 60),
      playing: wait.status === "playing" || wait.status === "counting_in",
      hasSvgPads: cfg.mode === "rockband" && cfg.padGeometries.length > 0,
      lanes: cfg.lanes,
      notes,
      score: activeScore,
      beatsPerBar: passage.beatsPerBar,
      visibleBeats,
      colors: cfg.colors,
      colored: cfg.coloredNotes,
      enabled: cfg.enabledSet,
      noteStyle: cfg.noteStyle,
      themeDef: cfg.themeDef,
      experienceMode: cfg.experienceMode,
      showSticking: cfg.showSticking,
      useUniversalStickingNotation: cfg.useUniversalStickingNotation,
      leftHanded: cfg.leftHanded,
      pieceFlash: flashes,
      hitTimes: practiceHitTimesRef.current,
      magic: practiceMagicRef.current,
    });

    if (cfg.mode === "rockband") drawRockBand(paint);
    else drawMelodics(paint);
  };

  useImperativeHandle(
    ref,
    () => ({
      drawFrame: (nowMs: number, dtSec: number) => {
        drawPracticeNow(nowMs, dtSec);
      },
      flashHit: (piece: PieceId) => {
        practiceFlashesRef.current[piece] = 1;
        practiceHitTimesRef.current[piece] =
          typeof performance !== "undefined" ? performance.now() : Date.now();
      },
    }),
    [],
  );

  // Repaint Practice/Learn canvas immediately when mode/lanes/theme/layout change while paused
  useEffect(() => {
    if (isGame) return;
    drawPracticeNow(typeof performance !== "undefined" ? performance.now() : Date.now(), 0);
  }, [
    isGame,
    mode,
    foldedLanes,
    colors,
    coloredNotes,
    noteStyle,
    theme,
    experienceMode,
    showSticking,
    useUniversalStickingNotation,
    leftHanded,
    stageSize.width,
    stageSize.height,
    practiceOverlay?.status,
    practiceOverlay?.judgmentSeq,
  ]);

  // In 2D (melodics) + bottom rolling strip, align staff playhead vertically with the 2D Hit Line
  const bottomRollingAnchorX =
    sheetInBottom && mode === "melodics" && bottomSheetFlow === "rolling" && stageSize.width >= 120
      ? Math.round(stageSize.offsetLeft + melodicsHitX(stageSize.width))
      : null;

  const extras =
    mode === "melodics" && !capabilities.filterToActivePieces ? extraPieces(lanes) : [];

  const allowMarkAndTrain = capabilities.showMarkAndTrain;

  // Stable callbacks so React.memo(SheetView) does not re-render hundreds of SVG measures on every HUD update.
  const handleDockBottom = useCallback(() => {
    onSheetDock?.("bottom");
  }, [onSheetDock]);

  const handleDockSide = useCallback(() => {
    onSheetDock?.("side");
  }, [onSheetDock]);

  const sheetOnDockBottom =
    onSheetDock && mode !== "staff" && budget.canShowBottomSheet ? handleDockBottom : undefined;
  const sheetOnDockSide = onSheetDock ? handleDockSide : undefined;

  return (
    <div
      className={`play-stage is-ctx-${context}`}
      data-play-stage={context}
      data-view={mode}
      data-tour={stageTourId}
    >
      {/* Unified internal Play Area HUD: Left telemetry (+ optional progressSlot) | Right 3D/2D/Partitura + Aux Sheet */}
      <PlayStageHud
        context={context}
        capabilities={capabilities}
        telemetry={telemetry}
        viewControls={viewControls}
        experienceMode={experienceMode}
        theme={theme}
        progressSlot={progressSlot}
        compact={budget.compactHeader}
        comboTourTarget={comboTourTarget}
      />

      <div
        ref={stageSplitRef}
        className="stage-split"
        data-pane={visible}
        data-axis={sheetInBottom ? "column" : "row"}
        data-sheet-dock={sheetInBottom ? "bottom" : "side"}
        data-screen={isGame ? "play" : "practice-play"}
        style={visible === "both" && !sheetInBottom ? { gridTemplateColumns: budget.splitColumns } : undefined}
      >
        {isGame && hasAnimatedSky && mode !== "staff" && skyCanvasRef ? (
          <canvas ref={skyCanvasRef} className="stage-sky" aria-hidden="true" />
        ) : null}

        <section
          className={`highway-pane${mode === "staff" ? " is-sheet" : ""}`}
          data-highway={mode}
          data-extras={extras.length > 0 ? "1" : "0"}
          aria-label={translate("pista")}
        >
          {mode === "melodics" ? (
            capabilities.filterToActivePieces ? (
              <PracticeLaneRail
                lanes={foldedLanes}
                flashPiece={flashPiece}
                colors={colors}
                activePieces={activePieces}
                pendingPieces={
                  practiceOverlay &&
                  (practiceOverlay.status === "waiting" || practiceOverlay.status === "armed")
                    ? practiceOverlay.pendingPieces
                    : EMPTY_PIECES
                }
                onPadHit={onPadHit}
                onTogglePiece={onTogglePiece}
              />
            ) : (
              <GameLaneRail
                lanes={lanes}
                flashPiece={flashPiece}
                colors={colors}
                activePieces={activePieces}
                onToggle={onTogglePiece}
                onEnableAll={onEnableAllPieces ?? (() => {})}
              />
            )
          ) : null}

          <div ref={stageWrapRef} className="highway-stage">
            <canvas ref={bgCanvasRef} className="game-canvas" />
            {mode === "rockband" ? (
              <PerspectiveArcadePadsSvg
                width={stageSize.width}
                height={stageSize.height}
                geometries={padGeometries}
                colors={colors}
                enabledPieces={enabledSet}
                theme={theme}
                padRefsMap={padRefsMap}
                onPadClick={onPadHit}
              />
            ) : null}
            <canvas ref={fgRef} className="fg-canvas" />

            {/* Game overlays inside stage (PerspectiveMascotHud / 3D PlayOverlay) */}
            {gameStageOverlay}

            {/* Practice / Learn contextual banners inside stage */}
            {practiceOverlay ? (
              <PracticeStageBanners overlay={practiceOverlay} colors={colors} />
            ) : null}
          </div>

          {upperCanvasRef ? <canvas ref={upperCanvasRef} className="upper-canvas" hidden /> : null}
          {gamePaneOverlay}
        </section>

        <section
          className={`sheet-pane${sheetInBottom ? " is-bottom" : ""}`}
          data-sheet-dock={sheetInBottom ? "bottom" : "side"}
          data-tour={visible === "both" ? "game-aux-sheet" : undefined}
          aria-label={translate("partitura")}
        >
          <SheetView
            locale={locale}
            score={sheetScore}
            form={sheetForm}
            colored={coloredNotes}
            colors={colors}
            looping={sheetLooping}
            clock={sheetClock}
            selection={allowMarkAndTrain ? selection : null}
            enabledPieces={activePieces}
            experienceMode={experienceMode}
            theme={theme}
            showSticking={showSticking}
            useUniversalStickingNotation={useUniversalStickingNotation}
            leftHanded={leftHanded}
            trainDisabled={allowMarkAndTrain ? trainDisabled : undefined}
            trainTooltip={allowMarkAndTrain ? trainTooltip : undefined}
            trainRangeLabel={allowMarkAndTrain ? trainRangeLabel : null}
            onTrain={allowMarkAndTrain ? onTrain : undefined}
            onClearSelection={allowMarkAndTrain ? onClearSelection : undefined}
            markMode={allowMarkAndTrain ? markMode : undefined}
            onMarkModeChange={allowMarkAndTrain ? onMarkModeChange : undefined}
            onEditInStudio={allowMarkAndTrain ? onEditInStudio : undefined}
            onDockBottom={sheetOnDockBottom}
            leanBottom={sheetInBottom}
            bottomFlow={bottomSheetFlow}
            bottomRollingAnchorX={bottomRollingAnchorX}
            onForm={onSheetForm ?? NOOP_FORM}
            onSelect={allowMarkAndTrain && onSelectBars ? onSelectBars : NOOP_SELECT}
            onSeek={allowMarkAndTrain ? onSeekBar : undefined}
            collapseLabel={translate("recolher_partitura")}
            onCollapse={onToggleAuxSheet}
          />
          {sheetInBottom ? (
            <BottomSheetDockControls
              bottomSheetFlow={bottomSheetFlow}
              onBottomSheetFlow={onBottomSheetFlow}
              canDockSide={budget.canShowSideSheet}
              onDockSide={sheetOnDockSide}
            />
          ) : null}
        </section>
      </div>

      {/* 3D Bottom Drum Dock (shown in 3D when bottom sheet isn't occupying the bottom band) */}
      {capabilities.showBottomDrumDock ? (
        <div className="dock-anchor" data-tour={isGame ? "game-dock" : undefined}>
          <PieceFooter
            flashPiece={flashPiece}
            colors={colors}
            activePieces={activePieces}
            slots={capabilities.filterToActivePieces ? foldedLanes : undefined}
            onToggle={onTogglePiece}
            onEnableAll={onEnableAllPieces ?? (() => {})}
          />
        </div>
      ) : null}

      {/* Full-stage modal overlay slot (e.g. WaitBriefingCard / WaitResultCard) */}
      {stageOverlay ? <div className="play-stage-practice-overlays">{stageOverlay}</div> : null}
    </div>
  );
});

/**
 * Compact reading & dock-position strip reserved on the right edge of the bottom-docked
 * auxiliary sheet (`sheetDock === "bottom"`). Intentionally omits `Marcar` and `Treinar`
 * so the horizontal staff stays uncluttered and noteheads are never covered.
 */
export function BottomSheetDockControls({
  bottomSheetFlow,
  onBottomSheetFlow,
  canDockSide = true,
  onDockSide,
}: {
  bottomSheetFlow: BottomSheetFlow;
  onBottomSheetFlow?: (flow: BottomSheetFlow) => void;
  canDockSide?: boolean;
  onDockSide?: () => void;
}) {
  if (!onBottomSheetFlow && !(canDockSide && onDockSide)) return null;
  return (
    <div className="sheet-bottom-dock-controls" role="group" aria-label={translate("controles_da_partitura_inferior")}>
      {onBottomSheetFlow ? (
        <button
          type="button"
          className={`sheet-bottom-flow-btn round-btn${bottomSheetFlow === "rolling" ? " is-on" : ""}`}
          data-bottom-sheet-flow={bottomSheetFlow}
          aria-pressed={bottomSheetFlow === "rolling"}
          aria-label={
            bottomSheetFlow === "rolling"
              ? translate("partitura_rolante_continua_trocar_para_por_linha_fixa")
              : translate("partitura_fixa_por_linha_trocar_para_rolante_continua")
          }
          title={
            bottomSheetFlow === "rolling"
              ? translate("rolando_continuo_clique_para_por_linha")
              : translate("por_linha_fixa_clique_para_rolando")
          }
          onClick={() => onBottomSheetFlow(bottomSheetFlow === "rolling" ? "paged" : "rolling")}
        >
          {bottomSheetFlow === "rolling" ? <RollingStaffIcon /> : <PagedStaffIcon />}
        </button>
      ) : null}
      {canDockSide && onDockSide ? (
        <button
          type="button"
          className="sheet-bottom-to-side-btn round-btn"
          aria-label={translate("mover_partitura_para_a_lateral")}
          title={translate("mover_partitura_para_a_lateral")}
          onClick={onDockSide}
        >
          <StaffPanelIcon />
        </button>
      ) : null}
    </div>
  );
}

function PracticeStageBanners({
  overlay,
  colors,
}: {
  overlay: PlayStagePracticeOverlay;
  colors: PieceColors;
}) {
  const showWrongArmedHint = overlay.status === "armed" && overlay.armedWrongPiece != null;
  const showCallBanner =
    overlay.callPhase !== "off" && (overlay.status === "playing" || overlay.status === "waiting");

  return (
    <>
      {showCallBanner ? (
        <div
          key={`${overlay.callPhase}-${overlay.callPauseBeatsLeft}`}
          className={`wm-call-turn-banner is-${overlay.callPhase}`}
          role="status"
          aria-live="polite"
          data-call-banner={overlay.callPhase}
        >
          {overlay.callPhase === "listen"
            ? translate("minha_vez_ouca_e_aprenda")
            : overlay.callPhase === "pause"
              ? overlay.callNextTurn === "play"
                ? translate("prepare_se_sua_vez_em_2", { v0: overlay.callPauseBeatsLeft })
                : translate("respire_proxima_demonstracao_em", { v0: overlay.callPauseBeatsLeft })
              : translate("sua_vez_toque_agora")}
        </div>
      ) : null}

      {overlay.status === "counting_in" && overlay.countInLabel ? (
        <div className="wm-countin-overlay" role="status" aria-live="assertive">
          <span className="wm-countin-kicker">{translate("contagem")}</span>
          <strong key={overlay.countInLabel} className="wm-countin-number">
            {overlay.countInLabel}
          </strong>
        </div>
      ) : null}

      {overlay.status === "armed" && overlay.armedPieces.length > 0 ? (
        <div
          key={overlay.armedHintSeq}
          className={`wm-armed-banner${showWrongArmedHint ? " is-hint" : ""}`}
          role="status"
          aria-live="polite"
        >
          <span className="wm-armed-text">
            {showWrongArmedHint ? translate("comece_tocando") : translate("toque_a_1a_nota_para_comecar")}
          </span>
          <div className="wm-armed-pieces">
            {overlay.armedPieces.map((piece) => {
              const col = colors[piece] ?? DEFAULT_COLORS[piece];
              return (
                <span
                  key={piece}
                  className="wm-armed-chip"
                  style={{ "--piece-color": col } as CSSProperties}
                >
                  <DrumPieceIcon piece={piece} color={col} size={20} decorative />
                  <span>{PIECES[piece].label}</span>
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="play-stage-practice-feedback">
        {overlay.outOfWindowHint ? (
          <div
            key={`hint-${overlay.outOfWindowHint.seq}`}
            className={`wm-judge-chip is-hint is-${overlay.outOfWindowHint.kind}`}
            data-out-of-window-hint={overlay.outOfWindowHint.kind}
            role="status"
            aria-live="polite"
          >
            <span className="wm-judge-word">{overlay.outOfWindowHint.label}</span>
            {overlay.outOfWindowHint.deltaMs != null ? (
              <span className="wm-judge-ms">
                {formatDeltaMs(overlay.outOfWindowHint.deltaMs)}
              </span>
            ) : null}
          </div>
        ) : overlay.lastJudgmentWord ? (
          <div
            key={overlay.judgmentSeq}
            className={`wm-judge-chip is-${overlay.lastJudgmentTone}`}
            aria-live="polite"
          >
            <span className="wm-judge-word">{overlay.lastJudgmentWord}</span>
            {overlay.lastJudgmentOffset ? (
              <span className="wm-judge-ms">{overlay.lastJudgmentOffset}</span>
            ) : null}
          </div>
        ) : null}

        {overlay.status === "waiting" && overlay.pendingPieces.length > 0 ? (
          <div
            className={`play-stage-waiting-pill${overlay.lastJudgmentTone === "miss" ? " is-overdue" : ""}`}
            role="status"
            aria-live="polite"
          >
            <span>{overlay.lastJudgmentTone === "miss" ? translate("toque_para_continuar") : translate("aguardando")}</span>
            {overlay.pendingPieces.map((id) => (
              <span
                key={id}
                className="wm-pending-chip"
                style={{ "--piece-color": colors[id] ?? DEFAULT_COLORS[id] } as CSSProperties}
              >
                <span className="wm-pending-dot" aria-hidden="true" />
                {PIECES[id].label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}

function PracticeLaneRail({
  lanes,
  flashPiece,
  colors,
  activePieces,
  pendingPieces,
  onPadHit,
  onTogglePiece,
}: {
  lanes: readonly PieceId[];
  flashPiece: PieceId | null;
  colors: PieceColors;
  activePieces: readonly PieceId[];
  pendingPieces: readonly PieceId[];
  onPadHit: (piece: PieceId) => void;
  onTogglePiece: (piece: PieceId) => void;
}) {
  const activeSet = useMemo(() => new Set(activePieces), [activePieces]);
  return (
    <div className="lane-rail is-practice-rail" data-lanes={lanes.length}>
      <div className="wm-dual-pieces-list">
        {lanes.map((piece) => {
          const color = colors[piece] ?? DEFAULT_COLORS[piece];
          const enabled = activeSet.has(piece);
          const flashing = flashPiece === piece;
          const awaiting = pendingPieces.includes(piece);
          return (
            <div
              key={piece}
              className={`wm-dual-piece-row${enabled ? "" : " is-muted"}${flashing ? " is-hit" : ""}${awaiting ? " is-awaiting" : ""}`}
              style={{ "--piece-color": color } as CSSProperties}
            >
              <div className="wm-piece-cell">
                <button
                  type="button"
                  className="wm-piece-trigger"
                  onClick={() => onPadHit(piece)}
                  title={translate("tocar_3", { v0: PIECES[piece].label })}
                >
                  <span className="wm-piece-icon">
                    <DrumPieceIcon piece={piece} color={color} size={26} decorative />
                  </span>
                  <span className="wm-piece-name">{PIECES[piece].label}</span>
                </button>
                <button
                  type="button"
                  className={`wm-eye-btn${enabled ? " is-on" : ""}`}
                  aria-label={
                    enabled
                      ? translate("desabilitar", { v0: PIECES[piece].label })
                      : translate("habilitar", { v0: PIECES[piece].label })
                  }
                  title={enabled ? translate("desabilitar_peca") : translate("habilitar_peca")}
                  aria-pressed={enabled}
                  onClick={() => onTogglePiece(piece)}
                >
                  <EyeToggleIcon open={enabled} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Dock pieces that are not a 2D lane. They stay tappable above the lanes in Game mode. */
function extraPieces(lanes: readonly PieceId[]): PieceId[] {
  const shown = new Set(foldOpenHihat(lanes));
  shown.add("hihat_open");
  shown.add("hihat_pedal");
  return LANE_ORDER.filter((id) => !shown.has(id));
}

function GameLaneRail({
  lanes,
  flashPiece,
  colors,
  activePieces,
  onToggle,
  onEnableAll,
}: {
  lanes: readonly PieceId[];
  flashPiece: PieceId | null;
  colors: PieceColors;
  activePieces: readonly PieceId[];
  onToggle: (id: PieceId) => void;
  onEnableAll: () => void;
}) {
  const column = foldOpenHihat(lanes.length > 0 ? lanes : LANE_ORDER);
  const extras = lanes.length > 0 ? extraPieces(lanes) : [];
  return (
    <>
      {extras.length > 0 ? (
        <PieceFooter
          flashPiece={flashPiece}
          colors={colors}
          activePieces={activePieces}
          slots={extras}
          orientation="row"
          showEye={false}
          className="lane-rail-extra"
          onToggle={onToggle}
          onEnableAll={onEnableAll}
        />
      ) : null}
      <div className="lane-rail" data-lanes={column.length} data-tour="game-dock">
        <PieceFooter
          flashPiece={flashPiece}
          colors={colors}
          activePieces={activePieces}
          slots={column}
          orientation="column"
          showEye
          onToggle={onToggle}
          onEnableAll={onEnableAll}
        />
      </div>
    </>
  );
}

const EMPTY_PIECES: readonly PieceId[] = [];
const NOOP_FORM = (_form: SheetFormPref) => {};
const NOOP_SELECT = (_start: number, _end: number) => {};

function EyeToggleIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path
        d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {open ? (
        <circle cx="12" cy="12" r="3" fill="currentColor" />
      ) : (
        <path d="M4 4l16 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      )}
    </svg>
  );
}
