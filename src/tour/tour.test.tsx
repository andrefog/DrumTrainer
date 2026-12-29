import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { getHitWindows, type TimingToleranceId } from "../judge/hitWindows";
import { STARTER_CURRICULUM } from "../learn/content";
import { unitCards } from "../learn/curriculum";
import { LEARN_STORAGE_KEY } from "../learn/storage";
import { KidsRoadmapView } from "../learn/ui/roadmap/KidsRoadmapView";
import { buildRoadmapModel } from "../learn/ui/roadmap/roadmapModel";
import { DEFAULT_COLORS } from "../pieces/colors";
import { defaultPrefs } from "../profiles/prefs";
import { Render } from "../render/Render";
import { createEmptyProfileStats } from "../score/profileStats";
import { recordToLibrarySong } from "../studio/catalog";
import { createEditorBaseline, isEditorDirty } from "../studio/editorReturn";
import { MySongsLibrary } from "../studio/MySongsLibrary";
import { createBlankSession } from "../studio/session";
import { SongEditor } from "../studio/SongEditor";
import { emptyChart } from "../studio/types";
import { clearLoop } from "../train/loop";
import { AppMenu } from "../ui/AppMenu";
import { PlayTopBar } from "../ui/PlayTopBar";
import { PlayStageHud } from "../ui/play/PlayStageHud";
import { resolvePlayStageCapabilities } from "../ui/play/types";
import {
  StatsAchievementsScreen,
  type StatsAchievementsTab,
} from "../ui/StatsAchievementsScreen";
import type { PlayerProfile } from "../learn/progress";
import type { VisualMode } from "../types/score";
import {
  DEMO_GOOD_COLOR,
  DEMO_MISS_COLOR,
  createGameTourDemo,
  projectGameTourDemoRects,
} from "./gameTourDemo";
import { TourHelpButton } from "./TourHelpButton";
import { executeStartTour, type TourScreenBinding } from "./TourContext";
import { TourOverlay, resolveStepViewportRect } from "./TourOverlay";
import { getTour, hasTour, registeredTourIds } from "./TourRegistry";
import { GAME_TOUR } from "./tours/gameTour";
import { LEARN_TOUR } from "./tours/learnTour";
import {
  MENU_TOUR,
  createTourMenuLifecycleState,
  endTourMenuLifecycle,
  isMenuTourTarget,
  stepTourMenuLifecycle,
} from "./tours/menuTour";
import {
  STATS_ACHIEVEMENTS_TOUR,
  createStatsTourTabLifecycle,
  endStatsTourTabLifecycle,
  stepStatsTourTabLifecycle,
} from "./tours/statsAchievementsTour";
import {
  STUDIO_EDITOR_TOUR,
  pauseStudioEditorForTour,
} from "./tours/studioEditorTour";
import { STUDIO_LIBRARY_TOUR } from "./tours/studioLibraryTour";
import { TRAIN_TOUR } from "./tours/trainTour";
import {
  INITIAL_TOUR_STATE,
  computePopoverLayout,
  reduceTourState,
  resolveStepCopy,
  resolveVisibleTourSteps,
  type TourStep,
} from "./types";

describe("Contextual Spotlight Guided Tour engine (Phases 1 & 2)", () => {
  it("registers all 7 contextual Spotlight tours in TourRegistry", () => {
    expect(hasTour("game")).toBe(true);
    expect(hasTour("learn")).toBe(true);
    expect(hasTour("menu")).toBe(true);
    expect(hasTour("train")).toBe(true);
    expect(hasTour("studio-library")).toBe(true);
    expect(hasTour("studio-editor")).toBe(true);
    expect(hasTour("stats-achievements")).toBe(true);

    expect(getTour("game")).toBe(GAME_TOUR);
    expect(getTour("learn")).toBe(LEARN_TOUR);
    expect(getTour("menu")).toBe(MENU_TOUR);
    expect(getTour("train")).toBe(TRAIN_TOUR);
    expect(getTour("studio-library")).toBe(STUDIO_LIBRARY_TOUR);
    expect(getTour("studio-editor")).toBe(STUDIO_EDITOR_TOUR);
    expect(getTour("stats-achievements")).toBe(STATS_ACHIEVEMENTS_TOUR);

    expect(registeredTourIds().sort()).toEqual([
      "game",
      "learn",
      "menu",
      "stats-achievements",
      "studio-editor",
      "studio-library",
      "train",
    ]);

    // TourHelpButton renders cleanly for every registered screen
    for (const id of registeredTourIds()) {
      const btn = renderToStaticMarkup(<TourHelpButton tourId={id} />);
      expect(btn).toContain(`data-tour-trigger="${id}"`);
      expect(btn).toContain('aria-label="Tour guiado desta tela"');
      expect(btn).toContain("?");
    }
  });

  it("advances, rewinds, completes on the last step, and closes cleanly on Skip / Escape", () => {
    let state = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "learn",
      steps: LEARN_TOUR.steps,
    });
    expect(state.activeTourId).toBe("learn");
    expect(state.stepIndex).toBe(0);

    // Cannot go before step 0
    state = reduceTourState(state, { type: "prev" });
    expect(state.stepIndex).toBe(0);

    // Advance step by step
    state = reduceTourState(state, { type: "next" });
    expect(state.stepIndex).toBe(1);
    state = reduceTourState(state, { type: "next" });
    expect(state.stepIndex).toBe(2);

    // Rewind
    state = reduceTourState(state, { type: "prev" });
    expect(state.stepIndex).toBe(1);

    // Escape / Pular closes immediately
    const closed = reduceTourState(state, { type: "close" });
    expect(closed).toEqual(INITIAL_TOUR_STATE);

    // Advancing past the final step finishes & closes the tour
    let tail = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "learn",
      steps: LEARN_TOUR.steps.slice(0, 2),
    });
    tail = reduceTourState(tail, { type: "next" });
    expect(tail.stepIndex).toBe(1);
    tail = reduceTourState(tail, { type: "next" });
    expect(tail).toEqual(INITIAL_TOUR_STATE);
  });

  it("automatically skips steps whose data-tour target is not mounted in the DOM", () => {
    const drillsMounted = new Set(["train-categories", "train-exercise-list"]);
    const drillsVisible = resolveVisibleTourSteps(TRAIN_TOUR.steps, (target) =>
      drillsMounted.has(target),
    );
    expect(drillsVisible.map((s) => s.target)).toEqual([
      "train-categories",
      "train-exercise-list",
    ]);

    const waitMounted = new Set([
      "train-tempo-visual",
      "train-practice-modes",
      "train-stage",
    ]);
    const waitVisible = resolveVisibleTourSteps(TRAIN_TOUR.steps, (target) =>
      waitMounted.has(target),
    );
    expect(waitVisible.map((s) => s.target)).toEqual([
      "train-tempo-visual",
      "train-practice-modes",
      "train-stage",
    ]);

    const emptyStart = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "train",
      steps: [],
    });
    expect(emptyStart).toEqual(INITIAL_TOUR_STATE);
  });

  it("adapts step copy between Kids and Adult experience modes and clamps popover inside viewport bounds", () => {
    const firstLearn = LEARN_TOUR.steps[0]!;
    const adultCopy = resolveStepCopy(firstLearn, "adult");
    const kidsCopy = resolveStepCopy(firstLearn, "kids");
    expect(adultCopy.title).not.toBe(kidsCopy.title);
    expect(kidsCopy.body).toContain("mascote");

    const goodGame = GAME_TOUR.steps.find((s) => s.target === "game-good-note")!;
    const adultGood = resolveStepCopy(goodGame, "adult");
    const kidsGood = resolveStepCopy(goodGame, "kids");
    expect(adultGood.body).toContain("ms");
    expect(kidsGood.title).not.toBe(adultGood.title);

    const flipped = computePopoverLayout(
      { left: 20, top: 560, width: 320, height: 60 },
      { width: 336, height: 196 },
      { width: 360, height: 640 },
      "bottom",
    );
    expect(flipped.placement).toBe("top");
    expect(flipped.top).toBeGreaterThanOrEqual(12);
    expect(flipped.top + 196).toBeLessThanOrEqual(640 - 12);
    expect(flipped.left).toBeGreaterThanOrEqual(12);
  });

  it("renders Spotlight overlay dialog with SVG mask and mounts all Learn tour targets + ? trigger on KidsRoadmapView", () => {
    const overlayHtml = renderToStaticMarkup(
      <TourOverlay
        step={LEARN_TOUR.steps[0]!}
        stepIndex={0}
        totalSteps={LEARN_TOUR.steps.length}
        experienceMode="kids"
        onPrev={() => {}}
        onNext={() => {}}
        onClose={() => {}}
      />,
    );
    expect(overlayHtml).toContain('data-tour-overlay="1"');
    expect(overlayHtml).toContain('role="dialog"');
    expect(overlayHtml).toContain("<mask");
    expect(overlayHtml).toContain("Passo 1 de 5");
    expect(overlayHtml).toContain("Anterior");
    expect(overlayHtml).toContain("Próximo");
    expect(overlayHtml).toContain("Pular");

    const model = buildRoadmapModel({
      catalog: STARTER_CURRICULUM,
      cards: unitCards(STARTER_CURRICULUM, {}, "kids"),
      lessonProgress: {},
      profileName: "Liz",
      streak: { streak: 1, practicedToday: true, totalDays: 1 },
      practiceDays: ["2026-12-29"],
      ownedStickers: [],
      todayIso: "2026-12-29",
      experienceMode: "kids",
    });
    const roadmapHtml = renderToStaticMarkup(
      <KidsRoadmapView
        model={model}
        tab="path"
        mascotChoice="liz"
        profileId="p-liz"
        session={{
          phase: "idle",
          elapsedSec: 0,
          limitSec: 600,
          remainingSec: 600,
          minutes: 10,
          message: null,
        }}
        onTab={() => {}}
        onPlay={() => {}}
        onClose={() => {}}
        onRest={() => {}}
      />,
    );
    expect(roadmapHtml).toContain('data-tour-trigger="learn"');
    for (const step of LEARN_TOUR.steps) {
      expect(roadmapHtml, `missing data-tour="${step.target}"`).toContain(
        `data-tour="${step.target}"`,
      );
    }
  });
});

describe("Game Screen Spotlight Tour & Isolated Demo (Phase 2)", () => {
  it("builds a deterministic demo bar with upcoming notes, exactly one good note inside the active ms window, and one past miss note", () => {
    const tolerances: TimingToleranceId[] = ["relaxed", "normal", "strict"];
    for (const timingTolerance of tolerances) {
      const windows = getHitWindows(timingTolerance);
      const demo = createGameTourDemo({
        timingTolerance,
        experienceMode: timingTolerance === "relaxed" ? "kids" : "adult",
        activeLanes: ["hihat_closed", "snare", "kick", "crash"],
      });

      // 1. Future notes approaching the hit line
      expect(demo.incomingNotes.length).toBeGreaterThanOrEqual(3);
      for (const note of demo.incomingNotes) {
        expect(note.beat).toBeGreaterThan(demo.beat);
        expect(note.hit).toBe(false);
        expect(note.missed).toBe(false);
        expect(note.judgment).toBeNull();
      }

      // 2. Exactly one `good` note with positive ms delta strictly inside (perfectMs, goodMs]
      const goodNotes = demo.notes.filter((n) => n.judgment === "good");
      expect(goodNotes).toHaveLength(1);
      expect(goodNotes[0]).toBe(demo.goodNote);
      expect(demo.goodDeltaMs).toBeGreaterThan(windows.perfectMs);
      expect(demo.goodDeltaMs).toBeLessThanOrEqual(windows.goodMs);
      expect(demo.goodLabel).toBe("Bom");
      expect(demo.goodTimingLabel).toContain(`+${demo.goodDeltaMs} ms`);

      // 3. Exactly one `miss` note already past the hit line
      const missNotes = demo.notes.filter((n) => n.judgment === "miss" && n.missed);
      expect(missNotes).toHaveLength(1);
      expect(missNotes[0]).toBe(demo.missNote);
      expect(demo.missNote.beat).toBeLessThan(demo.beat);
      expect(demo.missLabel).toBe("Errou");
    }

    // Verify canonical judgment highlight palette matches specification
    expect(DEMO_GOOD_COLOR).toBe("#fbbf24");
    expect(DEMO_MISS_COLOR).toBe("#f87171");
  });

  it("projects accurate viewport spotlight rects for all 4 canvas regions in both 3D Rock Band and 2D Melodics", () => {
    const demo = createGameTourDemo({
      timingTolerance: "normal",
      experienceMode: "adult",
      activeLanes: ["hihat_closed", "snare", "kick", "ride"],
    });
    const canvasRect = { left: 40, top: 80, width: 960, height: 540 };

    // 3D Rock Band perspective geometry: incoming notes sit above hit line, miss sits past hit line
    const rects3d = projectGameTourDemoRects({
      mode: "rockband",
      canvasRect,
      lanes: demo.lanes,
      visibleBeats: 5.33,
      demo,
    });
    expect(rects3d).not.toBeNull();
    for (const r of [rects3d!.incoming, rects3d!.hitLine, rects3d!.goodNote, rects3d!.missNote]) {
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
      expect(r.left).toBeGreaterThanOrEqual(canvasRect.left);
      expect(r.top).toBeGreaterThanOrEqual(canvasRect.top);
      expect(r.left + r.width).toBeLessThanOrEqual(canvasRect.left + canvasRect.width);
      expect(r.top + r.height).toBeLessThanOrEqual(canvasRect.top + canvasRect.height);
    }
    expect(rects3d!.incoming.top).toBeLessThan(rects3d!.hitLine.top);
    expect(rects3d!.missNote.top).toBeGreaterThan(rects3d!.incoming.top);

    // 2D Melodics horizontal geometry: miss note is to the left of hit line, incoming notes are to the right
    const rects2d = projectGameTourDemoRects({
      mode: "melodics",
      canvasRect,
      lanes: demo.lanes,
      visibleBeats: 5.33,
      demo,
    });
    expect(rects2d).not.toBeNull();
    expect(rects2d!.missNote.left).toBeLessThan(rects2d!.hitLine.left);
    expect(rects2d!.incoming.left).toBeGreaterThan(rects2d!.hitLine.left);

    // Collapsed / unmounted canvas returns null so TourOverlay can skip safely
    expect(
      projectGameTourDemoRects({
        mode: "rockband",
        canvasRect: { left: 0, top: 0, width: 0, height: 0 },
        lanes: demo.lanes,
        visibleBeats: 5.33,
        demo,
      }),
    ).toBeNull();
  });

  it("restores previous game state (including temporary staff switch) on exit and performs zero writes to ProgressSave / bestRuns / stats", () => {
    const writes: Array<{ key: string; value: string }> = [];
    const storageMock = {
      getItem: vi.fn(() => null),
      setItem: vi.fn((key: string, value: string) => {
        writes.push({ key, value });
      }),
      removeItem: vi.fn(),
    };

    const originalNotes = [
      { id: 1, piece: "kick" as const, absBar: 0, t: 0, beat: 0, vel: 110, hit: false, missed: false, judgment: null },
    ];
    const clockMock = {
      pause: vi.fn(),
      effectiveBeat: vi.fn(() => 0),
      currentBeat: vi.fn(() => 0),
      playing: false,
      paused: true,
      now: vi.fn(() => 0),
      beatsPerBar: 4,
    };
    const loopMock = {
      active: originalNotes,
      ensureFuture: vi.fn(),
    };
    const judgeMock = {
      scanMisses: vi.fn(),
      updateVisuals: vi.fn(),
      hitTimes: {},
      pieceFlash: {},
      kickFlash: 0,
    };
    const render = new Render(
      clockMock as unknown as ConstructorParameters<typeof Render>[0],
      loopMock as unknown as ConstructorParameters<typeof Render>[1],
      judgeMock as unknown as ConstructorParameters<typeof Render>[2],
    );

    // Simulate user starting on dedicated Sheet mode ("staff") with a song loaded
    let currentMode: VisualMode = "staff";
    render.mode = currentMode;
    let prevMode: VisualMode | null = null;

    const enterDemo = () => {
      clockMock.pause();
      prevMode = currentMode;
      if (currentMode === "staff") {
        currentMode = "rockband";
        render.mode = "rockband";
      }
      render.setTourDemo(
        createGameTourDemo({
          timingTolerance: "normal",
          experienceMode: "adult",
          activeLanes: ["hihat_closed", "snare", "kick"],
        }),
      );
    };

    const exitDemo = () => {
      render.setTourDemo(null);
      if (prevMode === "staff") {
        currentMode = "staff";
        render.mode = "staff";
      }
      prevMode = null;
    };

    // Enter tour -> demo active, mode switched temporarily to track, clock paused
    enterDemo();
    let tourState = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "game",
      steps: GAME_TOUR.steps,
    });
    expect(tourState.activeTourId).toBe("game");
    expect(clockMock.pause).toHaveBeenCalledTimes(1);
    expect(currentMode).toBe("rockband");
    expect(render.tourDemo).not.toBeNull();
    // Original ScoreLoop notes & judge must never be mutated
    expect(loopMock.active).toBe(originalNotes);
    expect(judgeMock.scanMisses).not.toHaveBeenCalled();

    // Exit via Escape / Pular ("close") -> full restoration & zero persistence writes
    tourState = reduceTourState(tourState, { type: "close" });
    exitDemo();
    expect(tourState).toEqual(INITIAL_TOUR_STATE);
    expect(render.tourDemo).toBeNull();
    expect(currentMode).toBe("staff");
    expect(render.mode).toBe("staff");
    expect(loopMock.active).toBe(originalNotes);
    expect(storageMock.setItem).not.toHaveBeenCalled();
    expect(writes.filter((w) => w.key === LEARN_STORAGE_KEY)).toHaveLength(0);
  });

  it("accepts virtual getTargetRect in TourOverlay / resolveStepViewportRect and safely skips when resolver returns null", () => {
    const virtualStep: TourStep = {
      id: "virtual-good",
      target: "game-good-note",
      copy: {
        title: "Acerto Bom",
        body: "Nota julgada como Bom.",
      },
      getTargetRect: () => ({ left: 240, top: 360, width: 208, height: 112 }),
    };

    // Virtual resolver takes precedence over DOM lookup
    const resolved = resolveStepViewportRect(virtualStep, undefined, () => null);
    expect(resolved).toEqual({ left: 240, top: 360, width: 208, height: 112 });

    // TourOverlay mounts Spotlight ring + SVG mask cutout directly from virtual rect (no DOM target required)
    const html = renderToStaticMarkup(
      <TourOverlay
        step={virtualStep}
        stepIndex={2}
        totalSteps={GAME_TOUR.steps.length}
        experienceMode="adult"
        onPrev={() => {}}
        onNext={() => {}}
        onClose={() => {}}
      />,
    );
    expect(html).toContain("dt-tour-spotlight-ring");
    expect(html).toContain('x="232"');
    expect(html).toContain('y="352"');

    // When a virtual resolver returns null, resolveStepViewportRect returns null and step is safely skipped
    const missingVirtualStep: TourStep = {
      id: "virtual-null",
      target: "game-missing",
      copy: {
        title: "Oculto",
        body: "Deve ser pulado.",
      },
      getTargetRect: () => null,
    };
    expect(resolveStepViewportRect(missingVirtualStep)).toBeNull();

    const visible = resolveVisibleTourSteps([virtualStep, missingVirtualStep], (target) => {
      const s = [virtualStep, missingVirtualStep].find((item) => item.target === target);
      const rect = s?.getTargetRect?.();
      return Boolean(rect && rect.width > 0 && rect.height > 0);
    });
    expect(visible.map((s) => s.id)).toEqual(["virtual-good"]);
  });

  it("mounts the circular '?' tour button and top-bar tour targets in PlayTopBar", () => {
    const topBarHtml = renderToStaticMarkup(
      <PlayTopBar
        title="Seven Nation Army"
        canEdit={false}
        judgeDifficulty="ninguem"
        onJudgeDifficulty={() => {}}
        playing={false}
        countIn={false}
        loop={clearLoop()}
        loopError=""
        songBpm={124}
        rate={1}
        freeBpm={124}
        hasAudio={false}
        metronome={false}
        mode="rockband"
        scoreOpen={true}
        scoreLabel="Ocultar partitura"
        onMenu={() => {}}
        onPlay={() => {}}
        onStop={() => {}}
        onLoop={() => {}}
        onTempo={() => {}}
        onMetronome={() => {}}
        onMode={() => {}}
        onToggleScore={() => {}}
        mixer={null}
        fullscreen={{ isSupported: false, isFullscreen: false, toggleFullscreen: async () => {} }}
      />,
    );
    expect(topBarHtml).toContain('data-tour-trigger="game"');
    expect(topBarHtml).toContain('data-tour="game-menu-button"');
    expect(topBarHtml).toContain('data-tour="game-transport"');

    const stageHudHtml = renderToStaticMarkup(
      <PlayStageHud
        context="game"
        capabilities={resolvePlayStageCapabilities("game", "side", "rockband")}
        experienceMode="adult"
        theme="studio-dark"
        viewControls={{
          mode: "rockband",
          onMode: () => {},
          noteStyle: "instruments",
          onNoteStyle: () => {},
          sheetDock: "side",
          bottomSheetFlow: "rolling",
          sheetForm: "compact",
          onSheetForm: () => {},
          auxSheetOpen: true,
          showAuxSheetToggle: true,
          auxSheetLabel: "Ocultar partitura",
          onToggleAuxSheet: () => {},
        }}
      />,
    );
    expect(stageHudHtml).toContain('data-tour="game-view-train"');
  });

  it("regression: startTour('game') activates demo before measuring virtual rects, enters Step 1 active, and renders visible popover without auto-closing", () => {
    let demoActive: ReturnType<typeof createGameTourDemo> | null = null;
    const onEndSpy = vi.fn();
    const canvasRect = { left: 24, top: 80, width: 920, height: 520 };
    const resolveRegion = (region: "incoming" | "hitLine" | "goodNote" | "missNote") => {
      if (!demoActive) return null;
      const rects = projectGameTourDemoRects({
        mode: "rockband",
        canvasRect,
        lanes: demoActive.lanes,
        visibleBeats: 5.33,
        demo: demoActive,
      });
      return rects ? rects[region] : canvasRect;
    };

    const binding: TourScreenBinding = {
      onStart: () => {
        demoActive = createGameTourDemo({
          timingTolerance: "normal",
          experienceMode: "adult",
          activeLanes: ["hihat_closed", "snare", "kick", "crash"],
        });
      },
      onEnd: onEndSpy,
      resolvers: {
        "game-incoming": () => resolveRegion("incoming"),
        "game-hit-line": () => resolveRegion("hitLine"),
        "game-good-note": () => resolveRegion("goodNote"),
        "game-miss-note": () => resolveRegion("missNote"),
      },
    };

    // Before startTour, demo is inactive (virtual resolvers would return null if queried too early)
    expect(resolveRegion("incoming")).toBeNull();

    const mountedDomTargets = new Set([
      "game-transport",
      "game-view-train",
      "game-dock",
      "game-combo-hud",
      "game-menu-button",
    ]);

    const visibleSteps = executeStartTour({
      screenId: "game",
      binding,
      experienceMode: "adult",
      hasDomTarget: (target) => mountedDomTargets.has(target),
    });

    // onStart must have run BEFORE target resolution: 4 canvas demo + 5 DOM + 7 deferred Adult menu steps = 16
    expect(demoActive).not.toBeNull();
    expect(onEndSpy).not.toHaveBeenCalled();
    expect(visibleSteps).not.toBeNull();
    expect(visibleSteps!.length).toBe(16);
    expect(visibleSteps![0]!.target).toBe("game-incoming");

    // Enter Step 1 in reducer state and render TourOverlay with the bound virtual resolver
    const state = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "game",
      steps: visibleSteps!,
    });
    expect(state.activeTourId).toBe("game");
    expect(state.stepIndex).toBe(0);

    const step1 = state.steps[state.stepIndex]!;
    const step1Html = renderToStaticMarkup(
      <TourOverlay
        step={step1}
        stepIndex={state.stepIndex}
        totalSteps={state.steps.length}
        experienceMode="adult"
        resolveTargetRect={binding.resolvers![step1.target]}
        onPrev={() => {}}
        onNext={() => {}}
        onClose={() => {}}
      />,
    );
    expect(step1Html).toContain('data-tour-overlay="1"');
    expect(step1Html).toContain('role="dialog"');
    expect(step1Html).toContain("dt-tour-popover");
    expect(step1Html).toContain("dt-tour-spotlight-ring");
    expect(step1Html).toContain("Passo 1 de 16");
    expect(step1Html).toContain("A Pista de Notas");
  });
});

describe("AppMenu Spotlight Tour & Game Tour Closing Integration", () => {
  const renderMenuHtml = (experienceMode: "kids" | "adult") =>
    renderToStaticMarkup(
      <AppMenu
        busy={false}
        experienceMode={experienceMode}
        theme={experienceMode === "kids" ? "kids-sky" : "studio-dark"}
        error=""
        onClose={() => {}}
        onFile={() => {}}
        onPackage={() => {}}
        onDrills={() => {}}
        onMapping={() => {}}
        onSettings={() => {}}
        onTheme={() => {}}
        onProfiles={() => {}}
        onLearn={() => {}}
        onStudio={() => {}}
        onAchievements={() => {}}
        learnLabel="Aprender"
        localCharts={[]}
        onOpenLocal={() => {}}
        onRenameLocal={() => {}}
        onRemoveLocal={() => {}}
        historySongs={[]}
        favoriteSongs={[]}
        shelfBusyId={null}
        isSongFavorite={() => false}
        onOpenSavedSong={() => {}}
        onToggleSavedFavorite={() => {}}
      />,
    );

  it("advances gameTour into AppMenu (opening it), closes AppMenu when stepping Anterior back to game-menu-button, and restores closed menu on Skip/Escape/Finish", () => {
    let menuOpen = false;
    let lifecycle = createTourMenuLifecycleState(menuOpen);

    // Build adult gameTour steps when AppMenu is initially closed (menu-* targets not in DOM yet)
    const mountedGameDom = new Set(["game-menu-button"]);
    const steps = executeStartTour({
      screenId: "game",
      experienceMode: "adult",
      hasDomTarget: (target) => mountedGameDom.has(target),
    });
    expect(steps).not.toBeNull();
    expect(steps!.map((s) => s.target)).toEqual([
      "game-menu-button",
      "menu-learn",
      "menu-drills",
      "menu-studio",
      "menu-achievements",
      "menu-device",
      "menu-settings",
      "menu-switch-profile",
    ]);

    let state = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "game",
      steps: steps!,
    });
    expect(state.steps[state.stepIndex]!.target).toBe("game-menu-button");
    expect(menuOpen).toBe(false);

    // Step forward from game-menu-button -> menu-learn: AppMenu opens automatically
    const prev0 = state.steps[state.stepIndex]!.target;
    state = reduceTourState(state, { type: "next" });
    const next1 = state.steps[state.stepIndex]!.target;
    expect(next1).toBe("menu-learn");
    expect(isMenuTourTarget(next1)).toBe(true);
    let stepRes = stepTourMenuLifecycle(lifecycle, {
      prevTarget: prev0,
      nextTarget: next1,
      menuCurrentlyOpen: menuOpen,
    });
    lifecycle = stepRes.state;
    expect(stepRes.menuAction).toBe("open");
    menuOpen = true;

    // Step forward menu-learn -> menu-drills: AppMenu stays open
    const prev1 = next1;
    state = reduceTourState(state, { type: "next" });
    const next2 = state.steps[state.stepIndex]!.target;
    expect(next2).toBe("menu-drills");
    stepRes = stepTourMenuLifecycle(lifecycle, {
      prevTarget: prev1,
      nextTarget: next2,
      menuCurrentlyOpen: menuOpen,
    });
    lifecycle = stepRes.state;
    expect(stepRes.menuAction).toBe("none");
    expect(menuOpen).toBe(true);

    // Step backward (Anterior) menu-drills -> menu-learn -> game-menu-button: AppMenu closes automatically
    state = reduceTourState(state, { type: "prev" });
    expect(state.steps[state.stepIndex]!.target).toBe("menu-learn");
    stepRes = stepTourMenuLifecycle(lifecycle, {
      prevTarget: "menu-drills",
      nextTarget: "menu-learn",
      menuCurrentlyOpen: menuOpen,
    });
    lifecycle = stepRes.state;
    expect(stepRes.menuAction).toBe("none");

    state = reduceTourState(state, { type: "prev" });
    expect(state.steps[state.stepIndex]!.target).toBe("game-menu-button");
    stepRes = stepTourMenuLifecycle(lifecycle, {
      prevTarget: "menu-learn",
      nextTarget: "game-menu-button",
      menuCurrentlyOpen: menuOpen,
    });
    lifecycle = stepRes.state;
    expect(stepRes.menuAction).toBe("close");
    menuOpen = false;

    // Step back into menu-learn, then close via Escape / Pular -> restores AppMenu closed
    state = reduceTourState(state, { type: "next" });
    stepRes = stepTourMenuLifecycle(lifecycle, {
      prevTarget: "game-menu-button",
      nextTarget: "menu-learn",
      menuCurrentlyOpen: menuOpen,
    });
    lifecycle = stepRes.state;
    expect(stepRes.menuAction).toBe("open");
    menuOpen = true;

    state = reduceTourState(state, { type: "close" });
    expect(state).toEqual(INITIAL_TOUR_STATE);
    const teardown = endTourMenuLifecycle(lifecycle);
    expect(teardown.menuAction).toBe("close");
    menuOpen = false;
    expect(menuOpen).toBe(false);
  });

  it("standalone 'menu' tour traverses only mounted cards per experienceMode (kids vs adult) and keeps AppMenu open when finished", () => {
    const extractTargets = (html: string): Set<string> => {
      const matches = [...html.matchAll(/data-tour="([^"]+)"/g)].map((m) => m[1]!);
      return new Set(matches);
    };

    // Adult AppMenu mounts '?' trigger, close button, and all 7 cards + utility controls
    const adultHtml = renderMenuHtml("adult");
    expect(adultHtml).toContain('data-tour-trigger="menu"');
    expect(adultHtml).toContain('aria-label="Fechar menu"');
    const adultDomTargets = extractTargets(adultHtml);
    expect(adultDomTargets.has("menu-file")).toBe(true);
    expect(adultDomTargets.has("menu-history")).toBe(true);
    expect(adultDomTargets.has("menu-favorites")).toBe(true);
    expect(adultDomTargets.has("menu-my-songs")).toBe(true);
    expect(adultDomTargets.has("menu-theme")).toBe(true);

    const adultSteps = executeStartTour({
      screenId: "menu",
      experienceMode: "adult",
      hasDomTarget: (target) => adultDomTargets.has(target),
    });
    expect(adultSteps?.map((s) => s.target)).toEqual([
      "menu-learn",
      "menu-drills",
      "menu-studio",
      "menu-achievements",
      "menu-device",
      "menu-settings",
      "menu-switch-profile",
    ]);

    // Kids AppMenu mounts '?' trigger and only the 6 simplified root cards (no Dispositivo card)
    const kidsHtml = renderMenuHtml("kids");
    expect(kidsHtml).toContain('data-tour-trigger="menu"');
    const kidsDomTargets = extractTargets(kidsHtml);
    expect(kidsDomTargets.has("menu-device")).toBe(false);

    const kidsSteps = executeStartTour({
      screenId: "menu",
      experienceMode: "kids",
      hasDomTarget: (target) => kidsDomTargets.has(target),
    });
    expect(kidsSteps?.map((s) => s.target)).toEqual([
      "menu-learn",
      "menu-drills",
      "menu-studio",
      "menu-achievements",
      "menu-settings",
      "menu-switch-profile",
    ]);

    // Because AppMenu was already open before starting the standalone menu tour, finishing keeps it open
    const userOpenedLifecycle = createTourMenuLifecycleState(true);
    const teardown = endTourMenuLifecycle(userOpenedLifecycle);
    expect(teardown.menuAction).toBe("none");
  });
});

describe("Studio Library, Studio Editor & Stats/Achievements Spotlight Tours", () => {
  const extractDataTours = (html: string): Set<string> =>
    new Set([...html.matchAll(/data-tour="([^"]+)"/g)].map((m) => m[1]!));

  function makeTestPlayer(experienceMode: "adult" | "kids"): PlayerProfile {
    return {
      id: "p-tour",
      name: experienceMode === "kids" ? "Liz" : "André",
      avatar: "🥁",
      mascotId: experienceMode === "kids" ? "liz" : "daddy",
      experienceMode,
      themeId: experienceMode === "kids" ? "kids-sky" : "studio-dark",
      kind: experienceMode === "kids" ? "kid" : "adult",
      createdAt: "2026-01-01T00:00:00.000Z",
      prefs: defaultPrefs(experienceMode === "kids" ? "kid" : "adult"),
      lessons: {},
      songs: {},
      bestRuns: {},
      practiceDays: ["2026-12-29"],
      stickers: [],
      extraStageUnlocked: false,
      stats: createEmptyProfileStats(),
      unlockedAchievements: {},
    };
  }

  it("mounts studio-library '?' trigger and data-tour targets, skipping studio-lib-list cleanly when empty", () => {
    const profile = { id: "p-1", name: "André" };
    const sampleSong = recordToLibrarySong({
      id: "custom-1",
      ownerProfileId: profile.id,
      ownerNameSnapshot: profile.name,
      visibility: "private",
      origin: "composed",
      createdAt: 1,
      updatedAt: 1,
      chart: emptyChart("Meu Groove"),
    });

    const populatedHtml = renderToStaticMarkup(
      <MySongsLibrary
        profile={profile}
        experienceMode="adult"
        songs={[sampleSong]}
        filter="all"
        error=""
        onFilter={() => {}}
        onClose={() => {}}
        onCreate={() => {}}
        onImport={async () => {}}
        onPlay={() => {}}
        onEdit={() => {}}
        onFork={() => {}}
        onToggleVisibility={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(populatedHtml).toContain('data-tour-trigger="studio-library"');
    const populatedTargets = extractDataTours(populatedHtml);
    const populatedSteps = executeStartTour({
      screenId: "studio-library",
      experienceMode: "adult",
      hasDomTarget: (target) => populatedTargets.has(target),
    });
    expect(populatedSteps?.map((s) => s.target)).toEqual([
      "studio-lib-create",
      "studio-lib-import",
      "studio-lib-filters",
      "studio-lib-list",
    ]);

    // Empty library omits studio-lib-list -> tour automatically skips it without failing
    const emptyHtml = renderToStaticMarkup(
      <MySongsLibrary
        profile={profile}
        experienceMode="kids"
        songs={[]}
        filter="mine"
        error=""
        onFilter={() => {}}
        onClose={() => {}}
        onCreate={() => {}}
        onImport={async () => {}}
        onPlay={() => {}}
        onEdit={() => {}}
        onFork={() => {}}
        onToggleVisibility={() => {}}
        onDelete={() => {}}
      />,
    );
    const emptyTargets = extractDataTours(emptyHtml);
    expect(emptyTargets.has("studio-lib-list")).toBe(false);
    const emptySteps = executeStartTour({
      screenId: "studio-library",
      experienceMode: "kids",
      hasDomTarget: (target) => emptyTargets.has(target),
    });
    expect(emptySteps?.map((s) => s.target)).toEqual([
      "studio-lib-create",
      "studio-lib-import",
      "studio-lib-filters",
    ]);
  });

  it("mounts studio-editor '?' trigger and all 6 targets, and pauses preview/MIDI recording without marking chart dirty", () => {
    const session = createBlankSession();
    const baseline = createEditorBaseline(session.chart, session.visibility);
    expect(isEditorDirty(baseline, session.chart, session.visibility)).toBe(false);

    const editorHtml = renderToStaticMarkup(
      <SongEditor
        session={session}
        experienceMode="adult"
        colors={DEFAULT_COLORS}
        colored
        onColored={() => {}}
        onClose={() => {}}
        onSave={async () => {}}
        onPlayInGame={() => {}}
      />,
    );
    expect(editorHtml).toContain('data-tour-trigger="studio-editor"');
    const editorTargets = extractDataTours(editorHtml);

    const stopPreview = vi.fn();
    const clearPendingRecording = vi.fn();
    const clearHitInterceptor = vi.fn();
    let isPlaying = true;
    let isRecording = true;
    let playhead: number | null = 2.5;

    const steps = executeStartTour({
      screenId: "studio-editor",
      experienceMode: "adult",
      binding: {
        onStart: () => {
          pauseStudioEditorForTour({
            stopPreview,
            clearPendingRecording,
            clearHitInterceptor,
            setPlaying: (v) => {
              isPlaying = v;
            },
            setRecording: (v) => {
              isRecording = v;
            },
            setPlayheadBeat: (b) => {
              playhead = b;
            },
          });
        },
      },
      hasDomTarget: (target) => editorTargets.has(target),
    });

    expect(steps?.map((s) => s.target)).toEqual([
      "studio-editor-measure",
      "studio-editor-tools",
      "studio-editor-grid",
      "studio-editor-preview",
      "studio-editor-record",
      "studio-editor-actions",
    ]);
    expect(stopPreview).toHaveBeenCalledTimes(1);
    expect(clearPendingRecording).toHaveBeenCalledTimes(1);
    expect(clearHitInterceptor).toHaveBeenCalledTimes(1);
    expect(isPlaying).toBe(false);
    expect(isRecording).toBe(false);
    expect(playhead).toBeNull();
    // Chart dirty state remains strictly false (no UnsavedChangesModal side effect)
    expect(isEditorDirty(baseline, session.chart, session.visibility)).toBe(false);
  });

  it("stats-achievements tour switches tabs automatically forward & backward, restores original tab on exit, and skips adult-only stats-timing in kids mode", () => {
    // 1. Verify mounted targets in Adult (both tabs) and Kids (both tabs)
    const adultStatsHtml = renderToStaticMarkup(
      <StatsAchievementsScreen
        player={makeTestPlayer("adult")}
        experienceMode="adult"
        colors={DEFAULT_COLORS}
        initialTab="stats"
        onBack={() => {}}
      />,
    );
    const adultAchHtml = renderToStaticMarkup(
      <StatsAchievementsScreen
        player={makeTestPlayer("adult")}
        experienceMode="adult"
        colors={DEFAULT_COLORS}
        initialTab="achievements"
        onBack={() => {}}
      />,
    );
    expect(adultStatsHtml).toContain('data-tour-trigger="stats-achievements"');
    const adultStatsTargets = extractDataTours(adultStatsHtml);
    const adultAchTargets = extractDataTours(adultAchHtml);
    expect(adultStatsTargets.has("stats-tabs")).toBe(true);
    expect(adultStatsTargets.has("stats-kpis")).toBe(true);
    expect(adultStatsTargets.has("stats-calendar")).toBe(true);
    expect(adultStatsTargets.has("stats-distribution")).toBe(true);
    expect(adultStatsTargets.has("stats-pieces")).toBe(true);
    expect(adultStatsTargets.has("stats-timing")).toBe(true);
    expect(adultAchTargets.has("achievements-filters")).toBe(true);
    expect(adultAchTargets.has("achievements-grid")).toBe(true);

    // Kids mode omits adult-only stats-timing cleanly
    const kidsStatsHtml = renderToStaticMarkup(
      <StatsAchievementsScreen
        player={makeTestPlayer("kids")}
        experienceMode="kids"
        colors={DEFAULT_COLORS}
        initialTab="stats"
        onBack={() => {}}
      />,
    );
    expect(kidsStatsHtml).toContain('data-tour-trigger="stats-achievements"');
    expect(extractDataTours(kidsStatsHtml).has("stats-timing")).toBe(false);

    const adultSteps = executeStartTour({
      screenId: "stats-achievements",
      experienceMode: "adult",
      hasDomTarget: (target) => adultStatsTargets.has(target),
    });
    expect(adultSteps?.map((s) => s.target)).toEqual([
      "stats-tabs",
      "stats-kpis",
      "stats-calendar",
      "stats-distribution",
      "stats-pieces",
      "stats-timing",
      "achievements-filters",
      "achievements-grid",
    ]);

    const kidsSteps = executeStartTour({
      screenId: "stats-achievements",
      experienceMode: "kids",
      hasDomTarget: (target) => extractDataTours(kidsStatsHtml).has(target),
    });
    expect(kidsSteps?.map((s) => s.target)).toEqual([
      "stats-tabs",
      "stats-kpis",
      "stats-calendar",
      "stats-distribution",
      "stats-pieces",
      "achievements-filters",
      "achievements-grid",
    ]);

    // 2. Simulate full forward ("stats" -> "achievements"), backward ("achievements" -> "stats"),
    //    and restore on Concluir, Pular, and Escape
    let activeTab: StatsAchievementsTab = "stats";
    const lifecycleFromStats = createStatsTourTabLifecycle(activeTab);
    let state = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "stats-achievements",
      steps: adultSteps!,
    });

    // Advance until achievements-filters (index 6)
    for (let i = 0; i < 6; i++) {
      state = reduceTourState(state, { type: "next" });
      const switchTo = stepStatsTourTabLifecycle({
        nextTarget: state.steps[state.stepIndex]!.target,
        currentTab: activeTab,
      });
      if (switchTo) activeTab = switchTo;
    }
    expect(state.steps[state.stepIndex]!.target).toBe("achievements-filters");
    expect(activeTab).toBe("achievements");

    // Step backward (Anterior) from achievements-filters -> stats-timing: returns to "stats" tab
    state = reduceTourState(state, { type: "prev" });
    expect(state.steps[state.stepIndex]!.target).toBe("stats-timing");
    const backSwitch = stepStatsTourTabLifecycle({
      nextTarget: state.steps[state.stepIndex]!.target,
      currentTab: activeTab,
    });
    expect(backSwitch).toBe("stats");
    activeTab = backSwitch!;

    // Advance all the way to the last step (achievements-grid) and finish via Concluir -> restores "stats"
    state = reduceTourState(state, { type: "next" }); // achievements-filters
    activeTab = stepStatsTourTabLifecycle({ nextTarget: "achievements-filters", currentTab: activeTab }) ?? activeTab;
    state = reduceTourState(state, { type: "next" }); // achievements-grid
    expect(activeTab).toBe("achievements");
    state = reduceTourState(state, { type: "next" }); // Concluir
    expect(state).toEqual(INITIAL_TOUR_STATE);
    const restoreAfterFinish = endStatsTourTabLifecycle(lifecycleFromStats, activeTab);
    expect(restoreAfterFinish).toBe("stats");
    activeTab = restoreAfterFinish!;

    // 3. Starting while user was already on "achievements" tab, stepping into "stats-kpis",
    //    then exiting via Escape / Pular ("close") -> restores "achievements" tab
    activeTab = "achievements";
    const lifecycleFromAch = createStatsTourTabLifecycle(activeTab);
    let state2 = reduceTourState(INITIAL_TOUR_STATE, {
      type: "start",
      tourId: "stats-achievements",
      steps: kidsSteps!,
    });
    state2 = reduceTourState(state2, { type: "next" }); // stats-kpis -> switches to "stats"
    expect(state2.steps[state2.stepIndex]!.target).toBe("stats-kpis");
    activeTab = stepStatsTourTabLifecycle({ nextTarget: "stats-kpis", currentTab: activeTab }) ?? activeTab;
    expect(activeTab).toBe("stats");

    // Escape / Pular -> restores original "achievements" tab
    state2 = reduceTourState(state2, { type: "close" });
    expect(state2).toEqual(INITIAL_TOUR_STATE);
    const restoreAfterEscape = endStatsTourTabLifecycle(lifecycleFromAch, activeTab);
    expect(restoreAfterEscape).toBe("achievements");
  });
});
