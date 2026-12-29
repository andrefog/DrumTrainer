import chestClosedUrl from "../../../assets/roadmap/chest.webp";
import chestOpenUrl from "../../../assets/roadmap/open-chest.webp";
import crashPropUrl from "../../../assets/roadmap/crash.webp";
import hihatPropUrl from "../../../assets/roadmap/hihat.webp";
import kickPropUrl from "../../../assets/roadmap/kick.webp";
import snarePropUrl from "../../../assets/roadmap/snare.webp";
import type { RoadmapChapter } from "./roadmapModel";

export type KidsBiomePropId = "snare" | "kick" | "hihat" | "crash";
export type KidsRoadPropSide = "top" | "bottom";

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
  /** Absolute X coordinate centered inside the chosen curve hollow (with subtle organic jitter). */
  readonly x: number;
  /** Vertical percentage: `~37..41%` for upper hollows (above valleys), `~74..78%` for lower hollows (below peaks). */
  readonly yPct: number;
  readonly tiltDeg: number;
};

/**
 * Illustrated WebP assets for the Kids adventure roadmap:
 * - Closed & opened treasure chest rewards
 * - 4 rotating drum-kit illustrations placed organically inside the open S-curve bends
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
 * Computes organic, deterministic drum-kit prop placements inside the open hollows ("vãos")
 * where the S-curve road bends:
 * - Upper hollows (`side: "top"`, `~37..41%`): directly above a valley node (`kidsY >= 58%`).
 * - Lower hollows (`side: "bottom"`, `~74..78%`): directly below a peak node's label pill (`kidsY < 58%`).
 * - Leaves 1 or 2 empty bends between drawings (stride 2 or 3 nodes):
 *   stride 3 naturally flips top <-> bottom, while stride 2 occasionally repeats the same side
 *   for a natural, hand-placed adventure-map feel.
 * - Avoids placing an upper prop over the active lesson's mascot pin and never repeats the same drum twice in a row.
 */
export function buildKidsRoadmapRoadProps(
  chapters: readonly RoadmapChapter[],
  stageHeight: number,
  activeLessonId: string | null = null,
): KidsRoadPropPlacement[] {
  const safeH = stageHeight > 0 ? stageHeight : 500;
  const valleyThresholdY = safeH * 0.58;
  const props: KidsRoadPropPlacement[] = [];
  let prevAssetIdx = -1;

  for (let chapterIdx = 0; chapterIdx < chapters.length; chapterIdx++) {
    const chapter = chapters[chapterIdx];
    const lessons = chapter.lessons;
    if (lessons.length === 0) continue;

    // Start at index 0 or 1 per chapter (seeded) so every chapter opens at a different rhythm
    const startOffset = stableRand(chapterIdx * 31 + 7) < 0.5 ? 1 : 0;
    let cursor = Math.min(startOffset, lessons.length - 1);
    let slot = 0;
    let lastSide: KidsRoadPropSide | null = null;
    let sameSideRun = 0;

    while (cursor < lessons.length) {
      let node = lessons[cursor];
      let isValley = node.kidsY >= valleyThresholdY;

      // Never crowd the "Você está aqui!" mascot pin sitting above the active valley node
      if (isValley && node.id === activeLessonId) {
        if (cursor + 1 < lessons.length) {
          cursor += 1;
          node = lessons[cursor];
          isValley = node.kidsY >= valleyThresholdY;
        } else {
          break;
        }
      }

      const side: KidsRoadPropSide = isValley ? "top" : "bottom";
      const r1 = stableRand(chapterIdx * 97 + cursor * 17 + slot * 13 + 3);
      const r2 = stableRand(chapterIdx * 53 + cursor * 29 + slot * 11 + 19);
      const r3 = stableRand(chapterIdx * 71 + cursor * 23 + slot * 7 + 41);

      // Pick a drum piece organically, never repeating the exact same instrument twice in a row
      let assetIdx = Math.floor(r1 * KIDS_ROADMAP_BIOME_PROPS.length);
      if (assetIdx === prevAssetIdx) {
        assetIdx = (assetIdx + 1 + Math.floor(r2 * 2)) % KIDS_ROADMAP_BIOME_PROPS.length;
      }
      prevAssetIdx = assetIdx;
      const asset = KIDS_ROADMAP_BIOME_PROPS[assetIdx];

      const jitterX = Math.round((r2 - 0.5) * 26); // subtle ±13px organic offset inside the hollow
      const x = Math.min(
        chapter.kidsXEnd - 72,
        Math.max(chapter.kidsXStart + 72, Math.round(node.kidsX + jitterX)),
      );

      let yPct: number;
      if (side === "top") {
        const hollowY = node.kidsY - 144 + (r3 - 0.5) * 16;
        yPct = clampPct((hollowY / safeH) * 100, 36, 41.5);
      } else {
        const extraPillClearance = node.pegada ? 10 : 0;
        const hollowY = node.kidsY + 168 + extraPillClearance + (r3 - 0.5) * 14;
        yPct = clampPct((hollowY / safeH) * 100, 74, 78.5);
      }

      const tiltSign = r3 < 0.5 ? 1 : -1;
      const tiltDeg = Math.round(asset.baseTiltDeg * tiltSign * (0.75 + r1 * 0.5));

      props.push({
        key: `${chapter.id}-prop-${slot}`,
        id: asset.id,
        src: asset.src,
        side,
        x,
        yPct: Math.round(yPct * 10) / 10,
        tiltDeg,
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

function clampPct(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}
