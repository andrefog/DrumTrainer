import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  type RectLike,
  type TourRectResolver,
  type TourScreenId,
  type TourStep,
} from "./types";

export type StartTourOptions = {
  /** Optional screen-local audio/transport pause callback invoked before opening the overlay. */
  onBeforeStart?: () => void;
};

export type TourScreenBinding = {
  /** Virtual viewport rect resolvers keyed by `step.target` (e.g. canvas sub-regions). */
  readonly resolvers?: Readonly<Record<string, TourRectResolver>>;
  /** Invoked before resolving steps when starting this screen's tour (e.g. activate isolated demo mode). */
  readonly onStart?: () => void;
  /** Invoked whenever the active step changes within this screen's tour (including moving back/forward). */
  readonly onStepChange?: (nextStep: TourStep | null, prevStep: TourStep | null) => void;
  /** Invoked when this screen's tour closes via Concluir, Pular, Escape, route change, or unmount. */
  readonly onEnd?: () => void;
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
  /** Register dynamic virtual target resolvers and start/end lifecycle hooks for a screen. */
  registerScreenBinding: (screenId: TourScreenId, binding: TourScreenBinding) => () => void;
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
  if (rect.width <= 0 && rect.height <= 0) return null;
  return el;
}

function isValidRect(rect: RectLike | null | undefined): rect is RectLike {
  return Boolean(rect && rect.width > 0 && rect.height > 0);
}

/**
 * Pure production orchestration for starting a screen tour:
 * 1. Invokes `onBeforeStart` hooks and the screen binding's `onStart()` (e.g. activates canvas demo)
 *    BEFORE resolving any virtual/DOM targets.
 * 2. Resolves visible steps using virtual resolvers (`step.getTargetRect` / `binding.resolvers`)
 *    and falls back to DOM lookup (`hasDomTarget`).
 * 3. Cleans up via `binding.onEnd()` only if zero valid steps exist.
 */
export function executeStartTour(input: {
  screenId: TourScreenId;
  binding?: TourScreenBinding;
  experienceMode?: ExperienceMode;
  onBeforeStartGlobal?: () => void;
  onBeforeStartLocal?: () => void;
  hasDomTarget?: (target: string) => boolean;
}): readonly TourStep[] | null {
  const def = getTour(input.screenId);
  if (!def) return null;

  input.onBeforeStartGlobal?.();
  input.onBeforeStartLocal?.();
  input.binding?.onStart?.();

  const domLookup = input.hasDomTarget ?? ((target: string) => queryTourElement(target) !== null);
  const visibleSteps = resolveVisibleTourSteps(
    def.steps,
    (target, step) => {
      if (step.deferredMount) {
        return true;
      }
      if (step.getTargetRect) {
        return isValidRect(step.getTargetRect());
      }
      const boundResolver = input.binding?.resolvers?.[target];
      if (boundResolver) {
        return isValidRect(boundResolver());
      }
      return domLookup(target);
    },
    input.experienceMode,
  );

  if (visibleSteps.length === 0) {
    input.binding?.onEnd?.();
    return null;
  }
  return visibleSteps;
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
  const experienceModeRef = useRef(experienceMode);
  experienceModeRef.current = experienceMode;
  const bindingsRef = useRef<Partial<Record<TourScreenId, TourScreenBinding>>>({});
  const activeTourRef = useRef<TourScreenId | null>(null);
  const activeStepRef = useRef<TourStep | null>(null);

  const finishActiveTour = useCallback(() => {
    const prevStep = activeStepRef.current;
    const prevTourId = activeTourRef.current;
    if (prevStep) {
      activeStepRef.current = null;
      prevStep.onExit?.();
      if (prevTourId) {
        bindingsRef.current[prevTourId]?.onStepChange?.(null, prevStep);
      }
    }
    if (prevTourId) {
      activeTourRef.current = null;
      bindingsRef.current[prevTourId]?.onEnd?.();
    }
  }, []);

  const resolveVirtualRect = useCallback(
    (tourId: TourScreenId, step: TourStep): RectLike | null => {
      if (step.getTargetRect) {
        const direct = step.getTargetRect();
        return isValidRect(direct) ? direct : null;
      }
      const resolver = bindingsRef.current[tourId]?.resolvers?.[step.target];
      if (!resolver) return null;
      const rect = resolver();
      return isValidRect(rect) ? rect : null;
    },
    [],
  );

  const startTour = useCallback(
    (screenId: TourScreenId, options?: StartTourOptions): boolean => {
      // Cleanly end any previous tour before starting a new one
      finishActiveTour();

      const visibleSteps = executeStartTour({
        screenId,
        binding: bindingsRef.current[screenId],
        experienceMode: experienceModeRef.current,
        onBeforeStartGlobal: onBeforeStartRef.current,
        onBeforeStartLocal: options?.onBeforeStart,
      });
      if (!visibleSteps) return false;

      activeTourRef.current = screenId;
      dispatch({ type: "start", tourId: screenId, steps: visibleSteps });
      return true;
    },
    [finishActiveTour],
  );

  const nextStep = useCallback(() => {
    dispatch({ type: "next" });
  }, []);

  const prevStep = useCallback(() => {
    dispatch({ type: "prev" });
  }, []);

  const closeTour = useCallback(() => {
    finishActiveTour();
    dispatch({ type: "close" });
  }, [finishActiveTour]);

  const registerScreenBinding = useCallback(
    (screenId: TourScreenId, binding: TourScreenBinding) => {
      bindingsRef.current[screenId] = binding;
      return () => {
        if (bindingsRef.current[screenId] === binding) {
          if (activeTourRef.current === screenId) {
            finishActiveTour();
            dispatch({ type: "close" });
          }
          delete bindingsRef.current[screenId];
        }
      };
    },
    [finishActiveTour],
  );

  const currentStep =
    state.activeTourId && state.steps[state.stepIndex]
      ? state.steps[state.stepIndex]!
      : null;

  // Fire per-step onEnter / onExit, screen onStepChange, and screen onEnd when finishing via "next"
  useEffect(() => {
    const prevStep = activeStepRef.current;
    const tourId = state.activeTourId ?? activeTourRef.current;
    if (prevStep && prevStep !== currentStep) {
      prevStep.onExit?.();
      activeStepRef.current = null;
    }
    if (currentStep && currentStep !== prevStep) {
      activeStepRef.current = currentStep;
      currentStep.onEnter?.();
      if (tourId) {
        bindingsRef.current[tourId]?.onStepChange?.(currentStep, prevStep);
      }
    }
    if (!state.activeTourId && activeTourRef.current) {
      finishActiveTour();
    }
  }, [currentStep, finishActiveTour, state.activeTourId]);

  useEffect(() => () => finishActiveTour(), [finishActiveTour]);

  const activeRectResolver = useMemo<TourRectResolver | undefined>(() => {
    if (!state.activeTourId || !currentStep) return undefined;
    if (currentStep.getTargetRect) return currentStep.getTargetRect;
    const tourId = state.activeTourId;
    const hasBound = Boolean(bindingsRef.current[tourId]?.resolvers?.[currentStep.target]);
    if (!hasBound) return undefined;
    return () => resolveVirtualRect(tourId, currentStep);
  }, [currentStep, resolveVirtualRect, state.activeTourId]);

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
      registerScreenBinding,
    }),
    [
      state.activeTourId,
      state.steps,
      state.stepIndex,
      currentStep,
      experienceMode,
      startTour,
      nextStep,
      prevStep,
      closeTour,
      registerScreenBinding,
    ],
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
          resolveTargetRect={activeRectResolver}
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
