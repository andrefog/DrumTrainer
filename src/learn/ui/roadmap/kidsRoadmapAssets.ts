import chestClosedUrl from "../../../assets/roadmap/chest.webp";
import chestOpenUrl from "../../../assets/roadmap/open-chest.webp";
import crashPropUrl from "../../../assets/roadmap/crash.webp";
import hihatPropUrl from "../../../assets/roadmap/hihat.webp";
import kickPropUrl from "../../../assets/roadmap/kick.webp";
import snarePropUrl from "../../../assets/roadmap/snare.webp";

export type KidsBiomePropId = "snare" | "kick" | "hihat" | "crash";

export type KidsBiomePropAsset = {
  readonly id: KidsBiomePropId;
  readonly src: string;
  readonly placement: "bottom-mid" | "bottom-left" | "top-left" | "bottom-right";
};

/**
 * Illustrated WebP assets for the Kids adventure roadmap:
 * - Closed & opened treasure chest rewards
 * - 4 rotating background drum-kit biome props (snare, kick, hi-hat, crash)
 */
export const KIDS_ROADMAP_CHEST_ASSETS = {
  closed: chestClosedUrl,
  open: chestOpenUrl,
} as const;

export const KIDS_ROADMAP_BIOME_PROPS: readonly KidsBiomePropAsset[] = [
  { id: "snare", src: snarePropUrl, placement: "bottom-mid" },
  { id: "kick", src: kickPropUrl, placement: "bottom-left" },
  { id: "hihat", src: hihatPropUrl, placement: "top-left" },
  { id: "crash", src: crashPropUrl, placement: "bottom-right" },
] as const;

export function biomePropForChapterIndex(index: number): KidsBiomePropAsset {
  const safe = Number.isFinite(index) ? Math.abs(Math.floor(index)) : 0;
  return KIDS_ROADMAP_BIOME_PROPS[safe % KIDS_ROADMAP_BIOME_PROPS.length];
}
