import { translate } from "../i18n/runtime";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ExperienceMode } from "../theme/themes";
import {
  computePopoverLayout,
  resolveStepCopy,
  type PopoverLayout,
  type RectLike,
  type TourRectResolver,
  type TourStep,
} from "./types";
import "./tour.css";

type Props = {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  experienceMode: ExperienceMode;
  /** Optional dynamic virtual viewport rect resolver (takes precedence over `[data-tour]`). */
  resolveTargetRect?: TourRectResolver;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
};

const DEFAULT_POPOVER_W = 336;
const DEFAULT_POPOVER_H = 196;

function findTarget(target: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const escaped =
    typeof CSS !== "undefined" && typeof CSS.escape === "function"
      ? CSS.escape(target)
      : target.replace(/["\\]/g, "\\$&");
  return document.querySelector<HTMLElement>(`[data-tour="${escaped}"]`);
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Pure helper resolving a step's viewport rect (virtual resolver first, falling back to DOM lookup).
 * Returns `null` when the target is unavailable so callers can skip cleanly.
 */
export function resolveStepViewportRect(
  step: TourStep,
  resolveVirtual?: TourRectResolver,
  domLookup: (target: string) => RectLike | null = (target) => {
    const el = findTarget(target);
    return el ? el.getBoundingClientRect() : null;
  },
): RectLike | null {
  const virtualFn = resolveVirtual ?? step.getTargetRect;
  if (virtualFn) {
    const rect = virtualFn();
    return rect && rect.width > 0 && rect.height > 0 ? rect : null;
  }
  const rect = domLookup(step.target);
  return rect && rect.width > 0 && rect.height > 0 ? rect : null;
}

export function TourOverlay({
  step,
  stepIndex,
  totalSteps,
  experienceMode,
  resolveTargetRect,
  onPrev,
  onNext,
  onClose,
}: Props) {
  const maskId = useId();
  const popoverRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== "undefined" ? window.innerWidth : 1280,
    height: typeof window !== "undefined" ? window.innerHeight : 720,
  }));
  const pad = step.padding ?? 8;
  const effectiveVirtualResolver = resolveTargetRect ?? step.getTargetRect;

  const [cutout, setCutout] = useState<RectLike | null>(() => {
    if (!effectiveVirtualResolver) return null;
    const r = resolveStepViewportRect(step, effectiveVirtualResolver);
    if (!r) return null;
    return {
      left: Math.max(0, r.left - pad),
      top: Math.max(0, r.top - pad),
      width: r.width + pad * 2,
      height: r.height + pad * 2,
    };
  });
  const [layout, setLayout] = useState<PopoverLayout>({
    left: 24,
    top: 24,
    placement: "bottom",
  });

  const measure = useCallback(
    (allowAutoSkip: boolean) => {
      if (typeof window === "undefined") return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ width: vw, height: vh });

      const r = resolveStepViewportRect(step, effectiveVirtualResolver);
      if (!r) {
        if ((effectiveVirtualResolver || step.deferredMount) && allowAutoSkip) {
          // Virtual or deferred target still unavailable after mount/animation settle: safely skip
          onNext();
          return;
        }
        setCutout(null);
        setLayout({
          left: Math.max(12, Math.round((vw - DEFAULT_POPOVER_W) / 2)),
          top: Math.max(12, Math.round((vh - DEFAULT_POPOVER_H) / 2)),
          placement: "bottom",
        });
        return;
      }

      const rect: RectLike = {
        left: Math.max(0, r.left - pad),
        top: Math.max(0, r.top - pad),
        width: Math.min(vw, r.width + pad * 2),
        height: Math.min(vh, r.height + pad * 2),
      };
      setCutout(rect);

      const popRect = popoverRef.current?.getBoundingClientRect();
      const popSize = {
        width: popRect && popRect.width > 0 ? popRect.width : DEFAULT_POPOVER_W,
        height: popRect && popRect.height > 0 ? popRect.height : DEFAULT_POPOVER_H,
      };
      setLayout(
        computePopoverLayout(rect, popSize, { width: vw, height: vh }, step.placement ?? "auto"),
      );
    },
    [effectiveVirtualResolver, onNext, pad, step],
  );

  // Smoothly scroll off-screen DOM targets into view & track resize/scroll for both DOM, deferred, and virtual targets
  useEffect(() => {
    let observedTarget: HTMLElement | null = null;
    let scrolledTarget = false;
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => scheduleMeasure(false)) : null;

    const attachDomTarget = () => {
      if (effectiveVirtualResolver) return;
      const el = findTarget(step.target);
      if (!el) return;
      if (observedTarget !== el) {
        if (observedTarget) ro?.unobserve(observedTarget);
        observedTarget = el;
        ro?.observe(el);
      }
      if (!scrolledTarget) {
        const r = el.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const outOfView = r.left < 16 || r.right > vw - 16 || r.top < 16 || r.bottom > vh - 16;
        if (outOfView && typeof el.scrollIntoView === "function") {
          scrolledTarget = true;
          el.scrollIntoView({
            behavior: prefersReducedMotion() ? "auto" : "smooth",
            block: "nearest",
            inline: "center",
          });
        }
      }
    };

    let rafId = 0;
    const scheduleMeasure = (allowAutoSkip: boolean) => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        attachDomTarget();
        measure(allowAutoSkip);
      });
    };

    attachDomTarget();
    // For deferredMount targets (e.g. AppMenu opening with 160ms animation), wait until post-animation
    // before allowing auto-skip so we never silently skip while the drawer is still mounting.
    scheduleMeasure(!step.deferredMount);
    const animTimer = window.setTimeout(() => scheduleMeasure(false), 180);
    const settleTimer = window.setTimeout(() => scheduleMeasure(true), 360);

    if (effectiveVirtualResolver && typeof document !== "undefined") {
      // Also observe the game canvas for virtual canvas targets when split-screen changes
      const canvas = document.querySelector<HTMLElement>(".game-canvas");
      if (canvas) ro?.observe(canvas);
    }
    if (popoverRef.current) ro?.observe(popoverRef.current);

    const onViewportChange = () => scheduleMeasure(false);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(animTimer);
      window.clearTimeout(settleTimer);
      ro?.disconnect();
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [effectiveVirtualResolver, measure, step.deferredMount, step.target]);

  useLayoutEffect(() => {
    // Wait until rAF before auto-skipping virtual targets so newly activated canvas demos can paint first
    measure(false);
  }, [measure, stepIndex]);

  // Keyboard navigation: ArrowRight, ArrowLeft, Escape (capture phase takes strict priority over AppMenu/modals)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        onClose();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        onNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        if (stepIndex > 0) onPrev();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose, onNext, onPrev, stepIndex]);

  const copy = resolveStepCopy(step, experienceMode);
  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= totalSteps - 1;

  return (
    <div
      className={`dt-tour-layer is-mode-${experienceMode}`}
      data-tour-overlay="1"
      data-tour-step={step.id}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Full-viewport click-blocking shield + crisp SVG <mask> Spotlight cutout */}
      <svg
        className="dt-tour-scrim-svg"
        width={viewport.width}
        height={viewport.height}
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        aria-hidden="true"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="#ffffff" />
            {cutout ? (
              <rect
                x={cutout.left}
                y={cutout.top}
                width={Math.max(0, cutout.width)}
                height={Math.max(0, cutout.height)}
                rx="14"
                ry="14"
                fill="#000000"
              />
            ) : null}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.width}
          height={viewport.height}
          className="dt-tour-scrim-fill"
          mask={`url(#${maskId})`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        />
      </svg>

      {cutout ? (
        <div
          className="dt-tour-spotlight-ring"
          aria-hidden="true"
          style={{
            left: cutout.left,
            top: cutout.top,
            width: cutout.width,
            height: cutout.height,
          }}
        />
      ) : null}

      <div
        ref={popoverRef}
        className={`dt-tour-popover is-placement-${layout.placement}`}
        role="dialog"
        aria-modal="true"
        aria-label={copy.title}
        style={{ left: layout.left, top: layout.top }}
      >
        <div className="dt-tour-popover-head">
          <span className="dt-tour-step-badge">
            {translate("passo")} {stepIndex + 1} de {totalSteps}
          </span>
          <button
            type="button"
            className="dt-tour-skip-btn"
            aria-label={translate("pular_tour")}
            title={translate("pular_tour_esc")}
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
            <span className="dt-tour-skip-label">{translate("pular")}</span>
          </button>
        </div>

        <h2 className="dt-tour-title">{copy.title}</h2>
        <p className="dt-tour-body">{copy.body}</p>

        <div className="dt-tour-actions">
          <button
            type="button"
            className="dt-tour-btn is-secondary"
            disabled={isFirst}
            onClick={onPrev}
          >
            {translate("anterior_2")}
          </button>
          <button
            type="button"
            className="dt-tour-btn is-primary"
            onClick={onNext}
          >
            {isLast ? translate("concluir") : translate("proximo")}
          </button>
        </div>
      </div>
    </div>
  );
}
