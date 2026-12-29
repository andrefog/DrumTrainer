import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ExperienceMode } from "../theme/themes";
import {
  computePopoverLayout,
  resolveStepCopy,
  type PopoverLayout,
  type RectLike,
  type TourStep,
} from "./types";
import "./tour.css";

type Props = {
  step: TourStep;
  stepIndex: number;
  totalSteps: number;
  experienceMode: ExperienceMode;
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

export function TourOverlay({
  step,
  stepIndex,
  totalSteps,
  experienceMode,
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
  const [cutout, setCutout] = useState<RectLike | null>(null);
  const [layout, setLayout] = useState<PopoverLayout>({
    left: 24,
    top: 24,
    placement: "bottom",
  });

  const pad = step.padding ?? 8;

  const measure = useCallback(() => {
    if (typeof window === "undefined") return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ width: vw, height: vh });

    const el = findTarget(step.target);
    if (!el) {
      setCutout(null);
      setLayout({
        left: Math.max(12, Math.round((vw - DEFAULT_POPOVER_W) / 2)),
        top: Math.max(12, Math.round((vh - DEFAULT_POPOVER_H) / 2)),
        placement: "bottom",
      });
      return;
    }

    const r = el.getBoundingClientRect();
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
    setLayout(computePopoverLayout(rect, popSize, { width: vw, height: vh }, step.placement ?? "auto"));
  }, [pad, step.placement, step.target]);

  // Smoothly scroll off-screen targets into view (e.g. horizontal Roadmap) before locking Spotlight
  useEffect(() => {
    const el = findTarget(step.target);
    if (!el) {
      measure();
      return;
    }
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const outOfView = r.left < 16 || r.right > vw - 16 || r.top < 16 || r.bottom > vh - 16;
    if (outOfView && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }

    let rafId = 0;
    const scheduleMeasure = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measure();
      });
    };

    scheduleMeasure();
    // Follow smooth scroll completion cleanly
    const settleTimer = window.setTimeout(scheduleMeasure, 320);

    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleMeasure) : null;
    ro?.observe(el);
    if (popoverRef.current) ro?.observe(popoverRef.current);

    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("scroll", scheduleMeasure, true);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      ro?.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", scheduleMeasure, true);
    };
  }, [measure, step.target]);

  useLayoutEffect(() => {
    measure();
  }, [measure, stepIndex]);

  // Keyboard navigation: ArrowRight, ArrowLeft, Escape
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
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
            Passo {stepIndex + 1} de {totalSteps}
          </span>
          <button
            type="button"
            className="dt-tour-skip-btn"
            aria-label="Pular tour"
            title="Pular tour (Esc)"
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
            <span className="dt-tour-skip-label">Pular</span>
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
            Anterior
          </button>
          <button
            type="button"
            className="dt-tour-btn is-primary"
            onClick={onNext}
          >
            {isLast ? "Concluir" : "Próximo"}
          </button>
        </div>
      </div>
    </div>
  );
}
