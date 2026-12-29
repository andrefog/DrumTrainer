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
  /** Absolute X coordinate in Kids roadmap stage pixels, anchored right along the S-curve. */
  readonly x: number;
  /** Vertical percentage (`38..64%`) aligned directly with the S-curve band (never near outer edges). */
  readonly yPct: number;
  readonly tiltDeg: number;
};

/**
 * Illustrated WebP assets for the Kids adventure roadmap:
 * - Closed & opened treasure chest rewards
 * - 4 rotating background drum-kit props (snare, kick, hi-hat, crash)
 */
export const KIDS_ROADMAP_CHEST_ASSETS = {
  closed: chestClosedUrl,
  open: chestOpenUrl,
} as const;

export const KIDS_ROADMAP_BIOME_PROPS: readonly KidsBiomePropAsset[] = [
  { id: "snare", src: snarePropUrl, baseTiltDeg: -7 },
  { id: "kick", src: kickPropUrl, baseTiltDeg: -4 },
  { id: "hihat", src: hihatPropUrl, baseTiltDeg: 4 },
  { id: "crash", src: crashPropUrl, baseTiltDeg: 7 },
] as const;

export function biomePropForChapterIndex(index: number): KidsBiomePropAsset {
  const safe = Number.isFinite(index) ? Math.abs(Math.floor(index)) : 0;
  return KIDS_ROADMAP_BIOME_PROPS[safe % KIDS_ROADMAP_BIOME_PROPS.length];
}

const PROP_NODE_STRIDE = 3;

/**
 * Computes decorative drum prop anchors tucked directly alongside / behind the S-curve bends
 * of each chapter so they always hug the roadmap regardless of viewport height.
 */
export function buildKidsRoadmapRoadProps(
  chapters: readonly RoadmapChapter[],
  stageHeight: number,
): KidsRoadPropPlacement[] {
  const safeH = stageHeight > 0 ? stageHeight : 500;
  const props: KidsRoadPropPlacement[] = [];

  for (let chapterIdx = 0; chapterIdx < chapters.length; chapterIdx++) {
    const chapter = chapters[chapterIdx];
    const nodes = [...chapter.lessons, chapter.checkpoint];
    if (nodes.length === 0) continue;

    if (nodes.length === 1) {
      const only = nodes[0];
      const asset = biomePropForChapterIndex(chapterIdx);
      const yPct = clampPct((only.kidsY / safeH) * 100, 38, 64);
      props.push({
        key: `${chapter.id}-prop-0`,
        id: asset.id,
        src: asset.src,
        x: Math.max(chapter.kidsXStart + 64, only.kidsX - 96),
        yPct,
        tiltDeg: asset.baseTiltDeg,
      });
      continue;
    }

    let slot = 0;
    for (let i = 0; i < nodes.length - 1; i += PROP_NODE_STRIDE) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const asset = biomePropForChapterIndex(chapterIdx + slot);
      const midX = Math.round((a.kidsX + b.kidsX) / 2);
      const midY = (a.kidsY + b.kidsY) / 2;
      // Tuck slightly above or below the midpoint directly behind the S-curve sweep
      const curveGoingDown = a.kidsY < b.kidsY;
      const anchorY = curveGoingDown ? midY - 62 : midY + 46;
      const yPct = clampPct((anchorY / safeH) * 100, 39, 63);
      const x = Math.min(chapter.kidsXEnd - 72, Math.max(chapter.kidsXStart + 72, midX + 16));

      props.push({
        key: `${chapter.id}-prop-${slot}`,
        id: asset.id,
        src: asset.src,
        x,
        yPct: Math.round(yPct * 10) / 10,
        tiltDeg: slot % 2 === 0 ? asset.baseTiltDeg : -asset.baseTiltDeg,
      });
      slot += 1;
    }
  }

  return props;
}

function clampPct(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}
