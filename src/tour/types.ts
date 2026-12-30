import type { ExperienceMode } from "../theme/themes";

export type TourScreenId =
  | "learn"
  | "train"
  | "game"
  | "menu"
  | "studio-library"
  | "studio-editor"
  | "stats-achievements";

export type TourPlacement = "auto" | "top" | "bottom" | "left" | "right";

export type TourCopy = {
  readonly title: string;
  readonly body: string;
  /** Playful, concise alternative copy used when `experienceMode === "kids"`. */
  readonly kidsTitle?: string;
  readonly kidsBody?: string;
};

export type TourRectResolver = () => RectLike | null;

export type TourStep = {
  readonly id: string;
  /** Matches `[data-tour="<target>"]` in the active DOM or a registered virtual target resolver. */
  readonly target: string;
  readonly copy: TourCopy;
  readonly placement?: TourPlacement;
  /** Spotlight cutout padding around the target bounding rect (default 8px). */
  readonly padding?: number;
  /**
   * When true, the target element mounts dynamically when entering the step (e.g. a drawer/menu
   * opened via `onEnter` / `onStepChange`), so `startTour` preserves it in the step queue and
   * `TourOverlay` waits for mount/animation before measuring.
   */
  readonly deferredMount?: boolean;
  /** Optional experience-mode filter when a control only exists in certain experience modes. */
  readonly experienceModes?: readonly ExperienceMode[];
  /** Optional direct dynamic viewport rectangle resolver (e.g. Canvas sub-regions). */
  readonly getTargetRect?: TourRectResolver;
  /** Optional lifecycle hook invoked when this step becomes active. */
  readonly onEnter?: () => void;
  /** Optional lifecycle hook invoked when leaving this step or closing the tour. */
  readonly onExit?: () => void;
};

export type TourDefinition = {
  readonly id: TourScreenId;
  readonly label: string;
  readonly steps: readonly TourStep[];
};

export type TourState = {
  readonly activeTourId: TourScreenId | null;
  readonly steps: readonly TourStep[];
  readonly stepIndex: number;
};

export type TourAction =
  | { readonly type: "start"; readonly tourId: TourScreenId; readonly steps: readonly TourStep[] }
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "close" };

export const INITIAL_TOUR_STATE: TourState = {
  activeTourId: null,
  steps: [],
  stepIndex: 0,
};

export function reduceTourState(state: TourState, action: TourAction): TourState {
  switch (action.type) {
    case "start": {
      if (action.steps.length === 0) return INITIAL_TOUR_STATE;
      return {
        activeTourId: action.tourId,
        steps: action.steps,
        stepIndex: 0,
      };
    }
    case "next": {
      if (!state.activeTourId || state.steps.length === 0) return INITIAL_TOUR_STATE;
      if (state.stepIndex + 1 >= state.steps.length) return INITIAL_TOUR_STATE;
      return { ...state, stepIndex: state.stepIndex + 1 };
    }
    case "prev": {
      if (!state.activeTourId || state.steps.length === 0) return INITIAL_TOUR_STATE;
      return { ...state, stepIndex: Math.max(0, state.stepIndex - 1) };
    }
    case "close":
      return INITIAL_TOUR_STATE;
  }
}

/** Filters a tour's steps down to targets currently mounted/present, skipping missing elements safely. */
export function resolveVisibleTourSteps(
  steps: readonly TourStep[],
  isTargetPresent: (target: string, step: TourStep) => boolean,
  experienceMode?: ExperienceMode,
): TourStep[] {
  return steps.filter((step) => {
    if (experienceMode && step.experienceModes && !step.experienceModes.includes(experienceMode)) {
      return false;
    }
    return isTargetPresent(step.target, step);
  });
}

export function resolveStepCopy(
  step: TourStep,
  experienceMode: ExperienceMode,
): { title: string; body: string } {
  if (experienceMode === "kids") {
    return {
      title: step.copy.kidsTitle ?? step.copy.title,
      body: step.copy.kidsBody ?? step.copy.body,
    };
  }
  return {
    title: step.copy.title,
    body: step.copy.body,
  };
}

export type RectLike = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

export type PopoverLayout = {
  readonly left: number;
  readonly top: number;
  readonly placement: Exclude<TourPlacement, "auto">;
};

const POPOVER_GAP = 14;
const VIEWPORT_MARGIN = 12;

/**
 * Pure smart popover positioning with automatic side-flipping and strict viewport clamping
 * so the tooltip never overflows `100dvh × 100vw`.
 */
export function computePopoverLayout(
  targetRect: RectLike,
  popoverSize: { readonly width: number; readonly height: number },
  viewport: { readonly width: number; readonly height: number },
  preferred: TourPlacement = "auto",
): PopoverLayout {
  const vw = Math.max(240, viewport.width);
  const vh = Math.max(240, viewport.height);
  const pw = Math.min(popoverSize.width, vw - VIEWPORT_MARGIN * 2);
  const ph = Math.min(popoverSize.height, vh - VIEWPORT_MARGIN * 2);

  const right = targetRect.left + targetRect.width;
  const bottom = targetRect.top + targetRect.height;
  const centerX = targetRect.left + targetRect.width / 2;
  const centerY = targetRect.top + targetRect.height / 2;

  const order: Exclude<TourPlacement, "auto">[] =
    preferred === "auto"
      ? ["bottom", "top", "right", "left"]
      : [
          preferred,
          ...(["bottom", "top", "right", "left"] as const).filter((p) => p !== preferred),
        ];

  const fits = (side: Exclude<TourPlacement, "auto">): boolean => {
    switch (side) {
      case "bottom":
        return bottom + POPOVER_GAP + ph + VIEWPORT_MARGIN <= vh;
      case "top":
        return targetRect.top - POPOVER_GAP - ph - VIEWPORT_MARGIN >= 0;
      case "right":
        return right + POPOVER_GAP + pw + VIEWPORT_MARGIN <= vw;
      case "left":
        return targetRect.left - POPOVER_GAP - pw - VIEWPORT_MARGIN >= 0;
    }
  };

  let chosen = order.find(fits);
  if (!chosen) {
    // Pick the side with the largest available room
    const spaces: Record<Exclude<TourPlacement, "auto">, number> = {
      bottom: vh - bottom,
      top: targetRect.top,
      right: vw - right,
      left: targetRect.left,
    };
    chosen = order.reduce((best, cur) => (spaces[cur] > spaces[best] ? cur : best), order[0]!);
  }

  let rawLeft = centerX - pw / 2;
  let rawTop = bottom + POPOVER_GAP;

  if (chosen === "top") {
    rawLeft = centerX - pw / 2;
    rawTop = targetRect.top - POPOVER_GAP - ph;
  } else if (chosen === "right") {
    rawLeft = right + POPOVER_GAP;
    rawTop = centerY - ph / 2;
  } else if (chosen === "left") {
    rawLeft = targetRect.left - POPOVER_GAP - pw;
    rawTop = centerY - ph / 2;
  }

  const left = Math.round(clamp(rawLeft, VIEWPORT_MARGIN, Math.max(VIEWPORT_MARGIN, vw - pw - VIEWPORT_MARGIN)));
  const top = Math.round(clamp(rawTop, VIEWPORT_MARGIN, Math.max(VIEWPORT_MARGIN, vh - ph - VIEWPORT_MARGIN)));

  return { left, top, placement: chosen };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
