import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { STARTER_CURRICULUM } from "../../content";
import { unitCards } from "../../curriculum";
import type { LessonProgress } from "../../progress";
import {
  KIDS_ROADMAP_BIOME_PROPS,
  KIDS_ROADMAP_CHEST_ASSETS,
  buildKidsRoadmapRoadProps,
} from "./kidsRoadmapAssets";
import { KidsRoadmapView } from "./KidsRoadmapView";
import { buildRoadmapModel } from "./roadmapModel";

function renderKidsPath(completeFirstUnit: boolean) {
  const lessonProgress: Record<string, LessonProgress> = {};
  const stars: Record<string, number> = {};
  if (completeFirstUnit) {
    const firstUnit = STARTER_CURRICULUM.units[0];
    for (const lessonId of firstUnit.lessonIds) {
      const lesson = STARTER_CURRICULUM.lessons.find((l) => l.id === lessonId);
      if (!lesson) continue;
      stars[lesson.id] = 3;
      lessonProgress[lesson.id] = {
        stars: 3,
        bestAccuracy: 100,
        attempts: 1,
        passes: 1,
        targetPasses: 1,
        bestBpm: lesson.bpmTarget,
        lastBpm: lesson.bpmTarget,
      };
    }
  }

  const model = buildRoadmapModel({
    catalog: STARTER_CURRICULUM,
    cards: unitCards(STARTER_CURRICULUM, stars, "kids"),
    lessonProgress,
    profileName: "Liz",
    streak: { streak: 1, practicedToday: true, totalDays: 1 },
    practiceDays: ["2026-12-29"],
    ownedStickers: [],
    todayIso: "2026-12-29",
    experienceMode: "kids",
  });

  return renderToStaticMarkup(
    <KidsRoadmapView
      model={model}
      tab="path"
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
}

describe("KidsRoadmapView illustrated WebP props & treasure chest", () => {
  it("renders closed chest WebP and all 4 decorative drum biome WebP props on a fresh trail", () => {
    const html = renderKidsPath(false);

    expect(html).toContain('data-chest-state="closed"');
    expect(html).toContain(KIDS_ROADMAP_CHEST_ASSETS.closed);
    expect(html).not.toContain('data-chest-state="open"');

    for (const prop of KIDS_ROADMAP_BIOME_PROPS) {
      expect(html).toContain(`data-biome-prop="${prop.id}"`);
      expect(html).toContain(prop.src);
    }
  });

  it("switches the chest checkpoint image to open-chest WebP with glow once Chapter 1 is completed", () => {
    const html = renderKidsPath(true);

    expect(html).toContain('data-chest-state="open"');
    expect(html).toContain(KIDS_ROADMAP_CHEST_ASSETS.open);
    expect(html).toContain("kids-rm-chest-glow");
  });

  it("places road props organically across both top and bottom curve hollows, skipping 1-2 bends with occasional same-side repeats", () => {
    const model = buildRoadmapModel({
      catalog: STARTER_CURRICULUM,
      cards: unitCards(STARTER_CURRICULUM, {}, "kids"),
      lessonProgress: {},
      profileName: "Liz",
      streak: { streak: 0, practicedToday: false, totalDays: 0 },
      practiceDays: [],
      ownedStickers: [],
      todayIso: "2026-12-29",
      experienceMode: "kids",
    });

    const props = buildKidsRoadmapRoadProps(model.chapters, model.kidsStageHeight, model.activeLessonId);
    expect(props.length).toBeGreaterThanOrEqual(model.chapters.length);
    // Must leave empty hollows (strictly fewer props than total lessons / 2)
    expect(props.length).toBeLessThan(model.lessons.length / 2);

    const topProps = props.filter((p) => p.side === "top");
    const bottomProps = props.filter((p) => p.side === "bottom");
    expect(topProps.length).toBeGreaterThan(0);
    expect(bottomProps.length).toBeGreaterThan(0);

    for (const p of topProps) {
      expect(p.yPct).toBeGreaterThanOrEqual(36);
      expect(p.yPct).toBeLessThanOrEqual(41.5);
    }
    for (const p of bottomProps) {
      expect(p.yPct).toBeGreaterThanOrEqual(74);
      expect(p.yPct).toBeLessThanOrEqual(78.5);
    }

    // Occasional same-side repeat happens naturally, and never repeats the exact same drum piece consecutively
    let hasSameSideRepeat = false;
    for (let i = 1; i < props.length; i++) {
      expect(props[i].id).not.toBe(props[i - 1].id);
      if (props[i].side === props[i - 1].side) hasSameSideRepeat = true;
    }
    expect(hasSameSideRepeat).toBe(true);

    // If a valley lesson is active, no upper prop is placed over its mascot pin
    const firstValley = model.chapters[0].lessons.find((l) => l.kidsY >= model.kidsStageHeight * 0.58);
    expect(firstValley).toBeTruthy();
    if (firstValley) {
      const propsWithActiveValley = buildKidsRoadmapRoadProps(
        model.chapters,
        model.kidsStageHeight,
        firstValley.id,
      );
      expect(
        propsWithActiveValley.some(
          (p) => p.side === "top" && Math.abs(p.x - firstValley.kidsX) < 30,
        ),
      ).toBe(false);
    }
  });
});
