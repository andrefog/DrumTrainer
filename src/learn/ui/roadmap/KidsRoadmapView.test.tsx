import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { playMascotArt } from "../../../ui/mascot/art";
import { PLAY_MASCOTS, type MascotChoice } from "../../../ui/mascot/mood";
import { STARTER_CURRICULUM } from "../../content";
import { unitCards } from "../../curriculum";
import type { LessonProgress } from "../../progress";
import {
  KIDS_ROADMAP_BIOME_PROPS,
  KIDS_ROADMAP_CHEST_ASSETS,
  KIDS_ROADMAP_LESSON_ASSETS,
  KIDS_ROADMAP_REWARD_ASSETS,
  buildKidsRoadmapRoadProps,
  resolveKidsLessonVisualState,
} from "./kidsRoadmapAssets";
import { KidsRoadmapView } from "./KidsRoadmapView";
import {
  buildAnchoredRoadPath,
  buildAnchoredRoadSegments,
  buildRoadmapModel,
  evaluateCubicBezier,
} from "./roadmapModel";

function renderKidsPath(
  completeFirstUnit: boolean,
  opts?: { profileName?: string; profileId?: string; mascotChoice?: MascotChoice },
) {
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
    profileName: opts?.profileName ?? "Liz",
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
      mascotChoice={opts?.mascotChoice}
      profileId={opts?.profileId}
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
      expect(p.y).toBeGreaterThanOrEqual(126);
      expect(p.y).toBeLessThanOrEqual(154);
    }
    for (const p of bottomProps) {
      expect(p.y).toBeGreaterThanOrEqual(418);
      expect(p.y).toBeLessThanOrEqual(448);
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

  it("renders the active profile mascot statically in normal mood on the greeting pill while keeping the animated SVG drum mascot on the road", () => {
    const lizHtml = renderKidsPath(false, {
      profileName: "Liz",
      profileId: "p-liz",
      mascotChoice: "liz",
    });

    // Greeting pill renders static normal-expression profile mascot image
    expect(lizHtml).toContain("Oi, Liz!");
    expect(lizHtml).toContain('data-header-avatar="liz"');
    expect(lizHtml).toContain('data-header-mascot="liz"');
    expect(lizHtml).toContain('data-header-mascot-expression="normal"');
    expect(lizHtml).toContain(`src="${playMascotArt("liz", "normal")}"`);

    // Animated SVG drum mascot next to "Você está aqui!" on the road stays intact
    expect(lizHtml).toContain("Você está aqui!");
    expect(lizHtml).toContain("mascot-avatar-svg");

    // Switching profile updates both name and avatar immediately
    const lionHtml = renderKidsPath(false, {
      profileName: "Tomás",
      profileId: "p-tomas",
      mascotChoice: "lion",
    });
    expect(lionHtml).toContain("Oi, Tomás!");
    expect(lionHtml).toContain('data-header-mascot="lion"');
    expect(lionHtml).toContain(`src="${playMascotArt("lion", "normal")}"`);

    // Random mascot resolves to a valid PlayMascotId in normal mood
    const randomHtml = renderKidsPath(false, {
      profileName: "Batera",
      profileId: "p-random",
      mascotChoice: "random",
    });
    const match = randomHtml.match(/data-header-mascot="([^"]+)"/);
    expect(match).not.toBeNull();
    expect(PLAY_MASCOTS).toContain(match![1]);

    // Omitting mascotChoice safely falls back to the SVG MascotAvatar
    const fallbackHtml = renderKidsPath(false);
    expect(fallbackHtml).toContain('data-header-avatar="fallback"');
  });

  it("keeps every lesson, medal, and chest anchor mathematically locked to the generated road curve (~0px error) from Chapter 1 through Chapter 9", () => {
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

    // Full curriculum spans 9 chapters (~98 lessons + 9 checkpoints = 107 anchors)
    expect(model.chapters.length).toBeGreaterThanOrEqual(9);
    expect(model.lessons.length).toBeGreaterThanOrEqual(90);
    expect(model.kidsAnchors).toHaveLength(model.boardItems.length);
    expect(model.adultAnchors).toHaveLength(model.boardItems.length);

    // 1. Every board item (lesson & checkpoint) shares exact pixel coords with its single-source anchor
    for (let i = 0; i < model.boardItems.length; i++) {
      const item = model.boardItems[i]!;
      const kAnchor = model.kidsAnchors[i]!;
      const aAnchor = model.adultAnchors[i]!;
      expect(item.id).toBe(kAnchor.id);
      expect(item.kidsX).toBe(kAnchor.x);
      expect(item.kidsY).toBe(kAnchor.y);
      expect(item.kidsPhase).toBe(kAnchor.phase);
      expect(item.adultX).toBe(aAnchor.x);
      expect(item.adultY).toBe(aAnchor.y);
      expect(item.adultPhase).toBe(aAnchor.phase);
    }

    // 2. Evaluate every generated cubic Bézier segment of the road curve at t=0 and t=1:
    // Euclidean distance between EVERY node center (start, middle ~50, end ~106) and the road curve is ~0px
    const segments = buildAnchoredRoadSegments(model.kidsAnchors);
    expect(segments).toHaveLength(model.kidsAnchors.length - 1);

    for (let i = 0; i < model.kidsAnchors.length; i++) {
      const anchor = model.kidsAnchors[i]!;
      const curvePoint =
        i === 0
          ? evaluateCubicBezier(segments[0]!, 0)
          : evaluateCubicBezier(segments[i - 1]!, 1);
      const dist = Math.hypot(curvePoint.x - anchor.x, curvePoint.y - anchor.y);
      expect(dist, `anchor #${i} (${anchor.id}) drifted ${dist}px from curve`).toBeLessThan(1e-6);

      // Verify outgoing segment also starts at the exact same anchor
      if (i < segments.length) {
        const startPt = evaluateCubicBezier(segments[i]!, 0);
        expect(Math.hypot(startPt.x - anchor.x, startPt.y - anchor.y)).toBeLessThan(1e-6);
      }
    }

    // Explicitly verify start (0), mid (~50), and final anchor appear in the rendered SVG path & station markers
    const pathD = buildAnchoredRoadPath(model.kidsAnchors, { leadInPx: 110, leadOutPx: 110 });
    const midIdx = Math.min(50, model.kidsAnchors.length - 1);
    for (const checkIdx of [0, midIdx, model.kidsAnchors.length - 1]) {
      const a = model.kidsAnchors[checkIdx]!;
      expect(pathD).toContain(`${a.x} ${a.y}`);
    }

    // 3. Rendered SVG shares exact 1:1 pixel dimensions with the stage (even with Final Boss + Extra Stage)
    const htmlWithBoss = renderToStaticMarkup(
      <KidsRoadmapView
        model={model}
        tab="path"
        mascotChoice="liz"
        profileId="p-liz"
        onFinalBoss={() => {}}
        extraStageUnlocked
        onExtraStage={() => {}}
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
    const expectedTotalWidth = model.kidsStageWidth + 380 + 360;
    expect(htmlWithBoss).toContain(`viewBox="0 0 ${expectedTotalWidth} ${model.kidsStageHeight}"`);
    expect(htmlWithBoss).not.toContain('class="kids-rm-road-svg" preserveAspectRatio="none"');
    expect(htmlWithBoss).toContain(`data-station-anchor="${model.kidsAnchors[0]!.id}"`);
    expect(htmlWithBoss).toContain(`data-station-anchor="${model.kidsAnchors[midIdx]!.id}"`);
    expect(htmlWithBoss).toContain(
      `data-station-anchor="${model.kidsAnchors[model.kidsAnchors.length - 1]!.id}"`,
    );

    // 4. Decorative drum props stay strictly in the opposite free space away from the white road strip
    const props = buildKidsRoadmapRoadProps(model.chapters, model.kidsStageHeight, model.activeLessonId);
    const anchorById = new Map(model.kidsAnchors.map((a) => [a.id, a]));
    for (const prop of props) {
      const anchor = anchorById.get(prop.anchorId);
      expect(anchor).toBeDefined();
      if (!anchor) continue;
      if (anchor.phase === "valley") {
        expect(prop.side).toBe("top");
        expect(anchor.y - prop.y).toBeGreaterThanOrEqual(150);
      } else {
        expect(prop.side).toBe("bottom");
        expect(prop.y - anchor.y).toBeGreaterThanOrEqual(180);
      }
    }
  });

  it("maps all 7 lesson/reward PNG states cleanly and prevents duplicate padlocks/stars", () => {
    // 1. Verify all 7 lesson visual states resolve to the expected PNG & lock rules
    expect(
      resolveKidsLessonVisualState(
        { unlocked: false, passed: false, stars: 0, platinum: false, sharp: false },
        false,
      ),
    ).toEqual({
      state: "locked",
      src: KIDS_ROADMAP_LESSON_ASSETS.locked,
      hideExternalLock: true,
    });
    expect(
      resolveKidsLessonVisualState(
        { unlocked: true, passed: false, stars: 0, platinum: false, sharp: false },
        true,
      ),
    ).toEqual({
      state: "current",
      src: KIDS_ROADMAP_LESSON_ASSETS.current,
      hideExternalLock: false,
    });
    expect(
      resolveKidsLessonVisualState(
        { unlocked: true, passed: false, stars: 0, platinum: false, sharp: false },
        false,
      ),
    ).toEqual({
      state: "unlocked",
      src: KIDS_ROADMAP_LESSON_ASSETS.current,
      hideExternalLock: false,
    });
    expect(
      resolveKidsLessonVisualState(
        { unlocked: true, passed: true, stars: 1, platinum: false, sharp: false },
        false,
      ).src,
    ).toBe(KIDS_ROADMAP_LESSON_ASSETS.star1);
    expect(
      resolveKidsLessonVisualState(
        { unlocked: true, passed: true, stars: 2, platinum: false, sharp: false },
        false,
      ).src,
    ).toBe(KIDS_ROADMAP_LESSON_ASSETS.star2);
    expect(
      resolveKidsLessonVisualState(
        { unlocked: true, passed: true, stars: 3, platinum: false, sharp: false },
        false,
      ),
    ).toEqual({
      state: "star-3",
      src: KIDS_ROADMAP_LESSON_ASSETS.star3,
      hideExternalLock: false,
    });
    expect(
      resolveKidsLessonVisualState(
        { unlocked: true, passed: true, stars: 3, platinum: true, sharp: true },
        false,
      ),
    ).toEqual({
      state: "platinum",
      src: KIDS_ROADMAP_LESSON_ASSETS.star3,
      hideExternalLock: false,
    });

    // 3. Rendered trail uses lesson-current & lesson-locked PNGs without duplicate stars or lesson lock badges
    const freshHtml = renderKidsPath(false);
    expect(freshHtml).toContain(`src="${KIDS_ROADMAP_LESSON_ASSETS.current}"`);
    expect(freshHtml).toContain(`src="${KIDS_ROADMAP_LESSON_ASSETS.locked}"`);
    expect(freshHtml).toContain(`src="${KIDS_ROADMAP_REWARD_ASSETS.medal}"`);
    expect(freshHtml).toContain(`src="${KIDS_ROADMAP_REWARD_ASSETS.trophy}"`);
    expect(freshHtml).toContain('data-reward-kind="medal" data-reward-visual="locked"');
    expect(freshHtml).toContain('data-reward-kind="trophy" data-reward-visual="locked"');
    expect(freshHtml).toContain("kids-rm-label-pill is-checkpoint");
    expect(freshHtml).not.toContain("kids-rm-stars-arc");

    // Locked lesson buttons must NOT contain an overlaid lock badge (since lesson-locked.png has its own padlock)
    const lockedLessonBtns =
      freshHtml.match(/<button[^>]*data-lesson-state="locked"[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(lockedLessonBtns.length).toBeGreaterThan(0);
    for (const btn of lockedLessonBtns) {
      expect(btn).not.toContain("kids-rm-lock-badge");
    }

    // Locked checkpoint medals/trophies MUST keep the external lock badge + grayscale locked class
    const lockedCheckpoints =
      freshHtml.match(/<button[^>]*data-checkpoint="[^"]+"[^>]*data-status="locked"[^>]*>[\s\S]*?<\/button>/g) ?? [];
    expect(lockedCheckpoints.length).toBeGreaterThan(0);
    for (const cp of lockedCheckpoints) {
      expect(cp).toContain("kids-rm-lock-badge");
      expect(cp).toContain("is-locked");
    }

    // Completed Chapter 1 renders lesson-star-3.png and preserves stars info in aria-label
    const completedCh1Html = renderKidsPath(true);
    expect(completedCh1Html).toContain(`src="${KIDS_ROADMAP_LESSON_ASSETS.star3}"`);
    expect(completedCh1Html).toContain("3 estrelas");
    // Unlocked Chapter 2 medal transitions out of locked grayscale
    expect(completedCh1Html).toContain('data-reward-kind="medal" data-reward-visual="unlocked"');
  });
});
