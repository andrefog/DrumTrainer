import chestClosedUrl from "../../../assets/roadmap/chest.webp";
import chestOpenUrl from "../../../assets/roadmap/open-chest.webp";
import crashPropUrl from "../../../assets/roadmap/crash.webp";
import hihatPropUrl from "../../../assets/roadmap/hihat.webp";
import kickPropUrl from "../../../assets/roadmap/kick.webp";
import snarePropUrl from "../../../assets/roadmap/snare.webp";
import type { RoadmapChapter } from "./roadmapModel";

export type KidsBiomePropId = "snare" | "kick" | "hihat" | "crash";

export type KidsBiomePropAsset = {
  readonly id: KidsBiomePropId;
  readonly src: string;
  readonly baseTiltDeg: number;
};

export type KidsRoadPropPlacement = {
  readonly key: string;
  readonly id: KidsBiomePropId;
  readonly src: string;
  /** Absolute X coordinate centered directly inside an S-curve valley hollow. */
  readonly x: number;
  /** Vertical percentage (`~39%`) centered inside the open U-bend above a valley node (zero road/node overlap). */
  readonly yPct: number;
  readonly tiltDeg: number;
};

/**
 * Illustrated WebP assets for the Kids adventure roadmap:
 * - Closed & opened treasure chest rewards
 * - 4 rotating drum-kit illustrations placed inside the open S-curve bends (snare, kick, hi-hat, crash)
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

/**
 * Computes decorative drum-kit prop coordinates nestled directly inside the open U-bend hollows
 * ("vãos das curvas") of the S-curve road:
 * - Centered horizontally at each valley node (`kidsY >= 290`, framed between its left/right peak nodes
 *   ~248px away on both sides).
 * - Positioned vertically inside the open bowl right above the valley curve (`~39%` of stage height),
 *   so the illustration is fully unobstructed (never hidden behind the road, never overlapping pads,
 *   labels, chapter badges, or the bottom dock).
 * - Automatically skips the active lesson's valley so the "Você está aqui!" mascot pin has clear space.
 */
export function buildKidsRoadmapRoadProps(
  chapters: readonly RoadmapChapter[],
  stageHeight: number,
  activeLessonId: string | null = null,
): KidsRoadPropPlacement[] {
  const safeH = stageHeight > 0 ? stageHeight : 500;
  const valleyThresholdY = safeH * 0.58; // Peaks sit at ~41-42% (206-212), valleys at ~67-68% (336-342)
  const props: KidsRoadPropPlacement[] = [];

  for (let chapterIdx = 0; chapterIdx < chapters.length; chapterIdx++) {
    const chapter = chapters[chapterIdx];
    const valleys = chapter.lessons.filter(
      (lesson) => lesson.kidsY >= valleyThresholdY && lesson.id !== activeLessonId,
    );

    if (valleys.length === 0) {
      // Fallback for very short chapters without a free valley node: tuck cleanly beside the chapter midpoint
      const anchorX = Math.round((chapter.kidsXStart + chapter.kidsXEnd) / 2);
      const asset = biomePropForChapterIndex(chapterIdx);
      props.push({
        key: `${chapter.id}-prop-0`,
        id: asset.id,
        src: asset.src,
        x: anchorX,
        yPct: 39,
        tiltDeg: asset.baseTiltDeg,
      });
      continue;
    }

    for (let slot = 0; slot < valleys.length; slot++) {
      const valley = valleys[slot];
      const asset = biomePropForChapterIndex(chapterIdx + slot);
      // Place directly in the open bowl above the valley node (~142px above valley center on a 500px stage -> ~39%)
      const hollowY = valley.kidsY - 142;
      const yPct = clampPct((hollowY / safeH) * 100, 36, 42);

      props.push({
        key: `${chapter.id}-prop-${slot}`,
        id: asset.id,
        src: asset.src,
        x: Math.round(valley.kidsX),
        yPct: Math.round(yPct * 10) / 10,
        tiltDeg: slot % 2 === 0 ? asset.baseTiltDeg : -asset.baseTiltDeg,
      });
    }
  }

  return props;
}

function clampPct(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}
