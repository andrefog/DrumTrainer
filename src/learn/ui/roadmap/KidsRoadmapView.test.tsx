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

  it("anchors road props right along the S-curve band (39..63% vertical) rather than outer viewport edges", () => {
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

    const props = buildKidsRoadmapRoadProps(model.chapters, model.kidsStageHeight);
    expect(props.length).toBeGreaterThanOrEqual(model.chapters.length);
    for (const p of props) {
      expect(p.yPct).toBeGreaterThanOrEqual(39);
      expect(p.yPct).toBeLessThanOrEqual(63);
    }
  });
});
