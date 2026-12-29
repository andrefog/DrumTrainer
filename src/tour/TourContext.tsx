import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { ExperienceMode } from "../theme/themes";
import { TourOverlay } from "./TourOverlay";
import { getTour } from "./TourRegistry";
import {
  INITIAL_TOUR_STATE,
  reduceTourState,
  resolveVisibleTourSteps,
  type TourScreenId,
  type TourStep,
} from "./types";

export type StartTourOptions = {
  /** Optional screen-local audio/transport pause callback invoked before opening the overlay. */
  onBeforeStart?: () => void;
};

export type TourContextValue = {
  activeTourId: TourScreenId | null;
  steps: readonly TourStep[];
  stepIndex: number;
  currentStep: TourStep | null;
  isOpen: boolean;
  experienceMode: ExperienceMode;
  startTour: (screenId: TourScreenId, options?: StartTourOptions) => boolean;
  nextStep: () => void;
  prevStep: () => void;
  closeTour: () => void;
};

const TourContext = createContext<TourContextValue | null>(null);

function queryTourElement(target: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const escaped =
    typeof CSS !== "undefined" && typeof CSS.escape === "function"
      ? CSS.escape(target)
      : target.replace(/["\\]/g, "\\$&");
  const el = document.querySelector<HTMLElement>(`[data-tour="${escaped}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  // Skip hidden / collapsed elements (`display: none`, 0x0 size)
  if (rect.width <= 0 && rect.height <= 0) return null;
  return el;
}

export function TourProvider({
  experienceMode,
  onBeforeStart,
  children,
}: {
  experienceMode: ExperienceMode;
  /** Global safety callback (e.g. pause active GameEngine clock / audition) called when any tour starts. */
  onBeforeStart?: () => void;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(reduceTourState, INITIAL_TOUR_STATE);
  const onBeforeStartRef = useRef(onBeforeStart);
  onBeforeStartRef.current = onBeforeStart;

  const startTour = useCallback(
    (screenId: TourScreenId, options?: StartTourOptions): boolean => {
      const def = getTour(screenId);
      if (!def) return false;
      onBeforeStartRef.current?.();
      options?.onBeforeStart?.();
      const visibleSteps = resolveVisibleTourSteps(
        def.steps,
        (target) => queryTourElement(target) !== null,
      );
      if (visibleSteps.length === 0) return false;
      dispatch({ type: "start", tourId: screenId, steps: visibleSteps });
      return true;
    },
    [],
  );

  const nextStep = useCallback(() => dispatch({ type: "next" }), []);
  const prevStep = useCallback(() => dispatch({ type: "prev" }), []);
  const closeTour = useCallback(() => dispatch({ type: "close" }), []);

  const currentStep =
    state.activeTourId && state.steps[state.stepIndex]
      ? state.steps[state.stepIndex]!
      : null;

  const value = useMemo<TourContextValue>(
    () => ({
      activeTourId: state.activeTourId,
      steps: state.steps,
      stepIndex: state.stepIndex,
      currentStep,
      isOpen: Boolean(state.activeTourId && currentStep),
      experienceMode,
      startTour,
      nextStep,
      prevStep,
      closeTour,
    }),
    [state.activeTourId, state.steps, state.stepIndex, currentStep, experienceMode, startTour, nextStep, prevStep, closeTour],
  );

  return (
    <TourContext.Provider value={value}>
      {children}
      {value.isOpen && currentStep ? (
        <TourOverlay
          step={currentStep}
          stepIndex={state.stepIndex}
          totalSteps={state.steps.length}
          experienceMode={experienceMode}
          onPrev={prevStep}
          onNext={nextStep}
          onClose={closeTour}
        />
      ) : null}
    </TourContext.Provider>
  );
}

export function useTour(): TourContextValue | null {
  return useContext(TourContext);
}
