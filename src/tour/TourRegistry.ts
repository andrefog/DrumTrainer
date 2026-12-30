import { GAME_TOUR } from "./tours/gameTour";
import { LEARN_TOUR } from "./tours/learnTour";
import { MENU_TOUR } from "./tours/menuTour";
import { STATS_ACHIEVEMENTS_TOUR } from "./tours/statsAchievementsTour";
import { STUDIO_EDITOR_TOUR } from "./tours/studioEditorTour";
import { STUDIO_LIBRARY_TOUR } from "./tours/studioLibraryTour";
import { TRAIN_TOUR } from "./tours/trainTour";
import type { TourDefinition, TourScreenId } from "./types";

/**
 * Central registry of contextual Spotlight tours covering every screen in DrumTrainner.
 */
const TOUR_REGISTRY: Readonly<Partial<Record<TourScreenId, TourDefinition>>> = {
  learn: LEARN_TOUR,
  train: TRAIN_TOUR,
  game: GAME_TOUR,
  menu: MENU_TOUR,
  "studio-library": STUDIO_LIBRARY_TOUR,
  "studio-editor": STUDIO_EDITOR_TOUR,
  "stats-achievements": STATS_ACHIEVEMENTS_TOUR,
};

export function getTour(screenId: TourScreenId): TourDefinition | null {
  return TOUR_REGISTRY[screenId] ?? null;
}

export function hasTour(screenId: TourScreenId): boolean {
  const tour = TOUR_REGISTRY[screenId];
  return Boolean(tour && tour.steps.length > 0);
}

export function registeredTourIds(): TourScreenId[] {
  return (Object.keys(TOUR_REGISTRY) as TourScreenId[]).filter((id) => hasTour(id));
}
