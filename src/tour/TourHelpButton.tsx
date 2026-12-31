import { translate } from "../i18n/runtime";
import { useTour } from "./TourContext";
import { hasTour } from "./TourRegistry";
import type { TourScreenId } from "./types";
import "./tour.css";

type Props = {
  /** Registered screen tour ID. Renders nothing if no tour is registered for this screen. */
  tourId: TourScreenId;
  /** Optional local callback to pause screen-specific playback/audition before starting the tour. */
  onBeforeStart?: () => void;
  className?: string;
};

/**
 * Standardized circular "?" help trigger button matching the Learn Roadmap circular back button.
 * Automatically stays hidden when no tour is registered for `tourId`.
 */
export function TourHelpButton({ tourId, onBeforeStart, className = "" }: Props) {
  const tour = useTour();
  if (!hasTour(tourId)) return null;

  return (
    <button
      type="button"
      className={`dt-tour-help-btn icon-action-btn${className ? ` ${className}` : ""}`}
      data-tour-trigger={tourId}
      aria-label={translate("tour_guiado_desta_tela")}
      title={translate("tour_guiado_desta_tela")}
      onClick={() => {
        tour?.startTour(tourId, { onBeforeStart });
      }}
    >
      <span className="dt-tour-help-glyph" aria-hidden="true">
        ?
      </span>
    </button>
  );
}
