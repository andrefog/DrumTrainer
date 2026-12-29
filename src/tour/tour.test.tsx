import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { STARTER_CURRICULUM } from "../learn/content";
import { unitCards } from "../learn/curriculum";
import { KidsRoadmapView } from "../learn/ui/roadmap/KidsRoadmapView";
import { buildRoadmapModel } from "../learn/ui/roadmap/roadmapModel";
import { TourHelpButton } from "./TourHelpButton";
import { TourOverlay } from "./TourOverlay";
import { getTour, hasTour, registeredTourIds } from "./TourRegistry";
import { LEARN_TOUR } from "./tours/learnTour";
import { TRAIN_TOUR } from "./tours/trainTour";
import {
  INITIAL_TOUR_STATE,
  computePopoverLayout,
  reduceTourState,
  resolveStepCopy,
  resolveVisibleTourSteps,
} from "./types";

describe("Contextual Spotlight Guided Tour engine (Phase 1)", () => {
  it("registers learn and train tours in TourRegistry while keeping unregistered screens hidden", () => {
    expect(hasTour("learn")).toBe(true);
    expect(hasTour("train")).toBe(true);
    expect(getTour("learn")).toBe(LEARN_TOUR);
    expect(getTour("train")).toBe(TRAIN_TOUR);

    // Phase 2+ screens must not expose a dead "?" button yet
    expect(hasTour("game")).toBe(false);
    expect(hasTour("studio")).toBe(false);
    expect(hasTour("stats")).toBe(false);
    expect(getTour("game")).toBeNull();
    expect(registeredTourIds().sort()).toEqual(["learn", "train"]);

    // TourHelpButton renders only for registered tours
    const learnBtn = renderToStaticMarkup(<TourHelpButton tourId="learn" />);
    expect(learnBtn).toContain('data-tour-trigger="learn"');
    expect(learnBtn).toContain('aria-label="Tour guiado desta tela"');
    expect(learnBtn).toContain("?");

    const gameBtn = renderToStaticMarkup(<TourHelpButton tourId="game" />);
    expect(gameBtn).toBe("");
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
    // On Drills library, only library targets exist -> wait-mode targets are skipped cleanly
    const drillsMounted = new Set(["train-categories", "train-exercise-list"]);
    const drillsVisible = resolveVisibleTourSteps(TRAIN_TOUR.steps, (target) =>
      drillsMounted.has(target),
    );
    expect(drillsVisible.map((s) => s.target)).toEqual([
      "train-categories",
      "train-exercise-list",
    ]);

    // On Wait Mode practice screen, only practice targets exist -> library targets are skipped cleanly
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

    // Empty visible list never enters an invalid open state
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

    // Near bottom edge of a small phone viewport -> flips cleanly to top without overflowing 100dvh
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

    // Verify all 5 Learn tour targets + circular "?" button exist in KidsRoadmapView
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
