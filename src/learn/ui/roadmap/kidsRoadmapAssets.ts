import chestClosedUrl from "../../../assets/roadmap/chest.webp";
import chestOpenUrl from "../../../assets/roadmap/open-chest.webp";
import crashPropUrl from "../../../assets/roadmap/crash.webp";
import hihatPropUrl from "../../../assets/roadmap/hihat.webp";
import kickPropUrl from "../../../assets/roadmap/kick.webp";
import snarePropUrl from "../../../assets/roadmap/snare.webp";
import type { RoadmapChapter, RoadmapLessonNode } from "./roadmapModel";

export type KidsBiomePropId = "snare" | "kick" | "hihat" | "crash";
export type KidsRoadPropSide = "top" | "bottom";
export type KidsLessonVisualState =
  | "locked"
  | "current"
  | "unlocked"
  | "star-1"
  | "star-2"
  | "star-3"
  | "platinum";

function roadmapPublicAssetUrl(fileName: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base.endsWith("/") ? base : `${base}/`}assets/roadmap/${fileName}`;
}

/** Public PNG assets for Kids roadmap lesson nodes (resolved against Vite BASE_URL). */
export const KIDS_ROADMAP_LESSON_ASSETS = {
  locked: roadmapPublicAssetUrl("lesson-locked.png"),
  current: roadmapPublicAssetUrl("lesson-current.png"),
  star1: roadmapPublicAssetUrl("lesson-star-1.png"),
  star2: roadmapPublicAssetUrl("lesson-star-2.png"),
  star3: roadmapPublicAssetUrl("lesson-star-3.png"),
} as const;

/** Public PNG assets for Kids roadmap chapter medals and final trophy. */
export const KIDS_ROADMAP_REWARD_ASSETS = {
  medal: roadmapPublicAssetUrl("medal.png"),
  trophy: roadmapPublicAssetUrl("trophy.png"),
} as const;

export type KidsLessonVisualResolution = {
  readonly state: KidsLessonVisualState;
  readonly src: string;
  /** True when the PNG already includes a baked-in padlock (suppresses duplicate HTML lock badge). */
  readonly hideExternalLock: boolean;
};

/**
 * Resolves the exact visual state and PNG asset for a Kids roadmap lesson node.
 * Preserves star/platinum priority while avoiding duplicate padlocks on locked lessons.
 */
export function resolveKidsLessonVisualState(
  lesson: Pick<RoadmapLessonNode, "unlocked" | "passed" | "stars" | "platinum" | "sharp">,
  isCurrent: boolean,
): KidsLessonVisualResolution {
  if (!lesson.unlocked) {
    return {
      state: "locked",
      src: KIDS_ROADMAP_LESSON_ASSETS.locked,
      hideExternalLock: true,
    };
  }
  if ((lesson.platinum || lesson.sharp) && (lesson.passed || lesson.stars >= 3)) {
    return {
      state: "platinum",
      src: KIDS_ROADMAP_LESSON_ASSETS.star3,
      hideExternalLock: false,
    };
  }
  if (lesson.stars >= 3) {
    return {
      state: "star-3",
      src: KIDS_ROADMAP_LESSON_ASSETS.star3,
      hideExternalLock: false,
    };
  }
  if (lesson.stars === 2) {
    return {
      state: "star-2",
      src: KIDS_ROADMAP_LESSON_ASSETS.star2,
      hideExternalLock: false,
    };
  }
  if (lesson.stars === 1) {
    return {
      state: "star-1",
      src: KIDS_ROADMAP_LESSON_ASSETS.star1,
      hideExternalLock: false,
    };
  }
  if (isCurrent) {
    return {
      state: "current",
      src: KIDS_ROADMAP_LESSON_ASSETS.current,
      hideExternalLock: false,
    };
  }
  return {
    state: "unlocked",
    src: KIDS_ROADMAP_LESSON_ASSETS.current,
    hideExternalLock: false,
  };
}

export type KidsBiomePropAsset = {
  readonly id: KidsBiomePropId;
  readonly src: string;
  readonly baseTiltDeg: number;
};

export type KidsRoadPropPlacement = {
  readonly key: string;
  readonly id: KidsBiomePropId;
  readonly src: string;
  readonly side: KidsRoadPropSide;
  /** Exact pixel X coordinate centered inside the opposite free hollow of the anchor. */
  readonly x: number;
  /** Exact pixel Y coordinate strictly inside the free space opposite to the road peak/valley. */
  readonly y: number;
  /** Equivalent vertical percentage (`y / stageHeight * 100`) retained for diagnostics/tests. */
  readonly yPct: number;
  readonly tiltDeg: number;
  /** Anchor ID this decorative prop is paired with. */
  readonly anchorId: string;
};

/**
 * Illustrated WebP assets for the Kids adventure roadmap:
 * - Closed & opened treasure chest rewards
 * - 4 rotating drum-kit illustrations placed organically inside the open hollows opposite each bend
 */
export const KIDS_ROADMAP_CHEST_ASSETS = {
  closed: chestClosedUrl,
  open: chestOpenUrl,
} as const;

export const KIDS_ROADMAP_BIOME_PROPS: readonly KidsBiomePropAsset[] = [
  { id: "snare", src: snarePropUrl, baseTiltDeg: -6 },
  { id: "kick", src: kickPropUrl, baseTiltDeg: -3 },
  { id: "hihat", src: hihatPropUrl, baseTiltDeg: 3 },
  { id: "crash", src: crashPropUrl, baseTiltDeg: 6 },
] as const;

export function biomePropForChapterIndex(index: number): KidsBiomePropAsset {
  const safe = Number.isFinite(index) ? Math.abs(Math.floor(index)) : 0;
  return KIDS_ROADMAP_BIOME_PROPS[safe % KIDS_ROADMAP_BIOME_PROPS.length];
}

/** Deterministic integer hash in `[0, 1)` so layout feels organic without render flicker. */
function stableRand(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x / 0x100000000;
}

/**
 * Computes organic, collision-free drum-kit prop placements directly from the roadmap's
 * Single-Source-of-Truth anchor grid (`kidsPhase: "peak" | "valley"`):
 * - At a **valley** anchor (`kidsY ≈ 328px`): places prop in the open upper sky hollow
 *   (`side: "top"`, `y ≈ 132..148px`), staying >150px clear above the white road strip.
 * - At a **peak** anchor (`kidsY ≈ 196px`): places prop in the open lower ground hollow
 *   (`side: "bottom"`, `y ≈ 422..438px`), staying >180px clear below the white road strip
 *   and cleanly beneath the node's title pill.
 * - Leaves 1 or 2 empty bends between drawings (stride 2 or 3 anchors) with occasional
 *   natural same-side repeats, never repeating the same instrument consecutively and never
 *   crowding the active lesson's "Você está aqui!" mascot pin.
 */
export function buildKidsRoadmapRoadProps(
  chapters: readonly RoadmapChapter[],
  stageHeight: number,
  activeLessonId: string | null = null,
): KidsRoadPropPlacement[] {
  const safeH = stageHeight > 0 ? stageHeight : 500;
  const props: KidsRoadPropPlacement[] = [];
  let prevAssetIdx = -1;

  for (let chapterIdx = 0; chapterIdx < chapters.length; chapterIdx++) {
    const chapter = chapters[chapterIdx];
    const lessons = chapter.lessons;
    if (lessons.length === 0) continue;

    // Start at index 0 or 1 per chapter (seeded) so every chapter opens with organic variety
    const startOffset = stableRand(chapterIdx * 31 + 7) < 0.5 ? 1 : 0;
    let cursor = Math.min(startOffset, lessons.length - 1);
    let slot = 0;
    let lastSide: KidsRoadPropSide | null = null;
    let sameSideRun = 0;

    while (cursor < lessons.length) {
      let node = lessons[cursor];
      let isValley = node.kidsPhase === "valley";

      // Never crowd the "Você está aqui!" mascot pin sitting above the active valley node
      if (isValley && node.id === activeLessonId) {
        if (cursor + 1 < lessons.length) {
          cursor += 1;
          node = lessons[cursor];
          isValley = node.kidsPhase === "valley";
        } else {
          break;
        }
      }

      const side: KidsRoadPropSide = isValley ? "top" : "bottom";
      const r1 = stableRand(chapterIdx * 97 + cursor * 17 + slot * 13 + 3);
      const r2 = stableRand(chapterIdx * 53 + cursor * 29 + slot * 11 + 19);
      const r3 = stableRand(chapterIdx * 71 + cursor * 23 + slot * 7 + 41);

      let assetIdx = Math.floor(r1 * KIDS_ROADMAP_BIOME_PROPS.length);
      if (assetIdx === prevAssetIdx) {
        assetIdx = (assetIdx + 1 + Math.floor(r2 * 2)) % KIDS_ROADMAP_BIOME_PROPS.length;
      }
      prevAssetIdx = assetIdx;
      const asset = KIDS_ROADMAP_BIOME_PROPS[assetIdx];

      const jitterX = Math.round((r2 - 0.5) * 20); // subtle ±10px offset centered inside the opposite hollow
      const x = Math.min(
        chapter.kidsXEnd - 72,
        Math.max(chapter.kidsXStart + 72, Math.round(node.kidsX + jitterX)),
      );

      // Strictly placed in the opposite free space away from the white road strip (38px wide)
      let y: number;
      if (side === "top") {
        // Above a valley anchor (~328px): keep strictly inside [126..154] px (>150px clear of road, below chapter badge)
        y = Math.round(clamp(node.kidsY - 188 + (r3 - 0.5) * 14, 126, 154));
      } else {
        // Below a peak anchor (~196px): keep strictly inside [418..444] px (below label pill & >200px clear of road)
        const extraPillClearance = node.pegada ? 8 : 0;
        y = Math.round(clamp(node.kidsY + 230 + extraPillClearance + (r3 - 0.5) * 12, 418, Math.min(safeH - 52, 448)));
      }

      const yPct = Math.round(((y / safeH) * 100) * 10) / 10;
      const tiltSign = r3 < 0.5 ? 1 : -1;
      const tiltDeg = Math.round(asset.baseTiltDeg * tiltSign * (0.75 + r1 * 0.5));

      props.push({
        key: `${chapter.id}-prop-${slot}`,
        id: asset.id,
        src: asset.src,
        side,
        x,
        y,
        yPct,
        tiltDeg,
        anchorId: node.id,
      });

      if (side === lastSide) {
        sameSideRun += 1;
      } else {
        lastSide = side;
        sameSideRun = 1;
      }

      // Advance 2 nodes (1 empty bend -> repeats same side) or 3 nodes (2 empty bends -> switches top/bottom).
      // Cap consecutive same-side runs at 2 so the trail stays balanced while still feeling spontaneous.
      const stepSeed = stableRand(chapterIdx * 131 + cursor * 37 + slot * 19 + 5);
      const stride = sameSideRun >= 2 ? 3 : stepSeed < 0.36 ? 2 : 3;
      cursor += stride;
      slot += 1;
    }
  }

  return props;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}
