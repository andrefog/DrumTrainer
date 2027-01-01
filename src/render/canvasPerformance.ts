export type CanvasPerformanceMode = "auto" | "tablet" | "quality";

export const CANVAS_PERFORMANCE_MODES: readonly CanvasPerformanceMode[] = [
  "auto",
  "tablet",
  "quality",
];

export const CANVAS_PERFORMANCE_LABELS: Record<
  CanvasPerformanceMode,
  { label: string; description: string }
> = {
  auto: {
    label: "Automático",
    description: "Usa modo Leve (1×) no Android/tablet e até 1,5× no desktop.",
  },
  tablet: {
    label: "Desempenho / Tablet",
    description: "Trava a resolução dos canvas em 1× para máxima fluidez e menor lag MIDI.",
  },
  quality: {
    label: "Alta nitidez",
    description: "Permite até 1,5× de resolução em telas de alta densidade.",
  },
};

export function parseCanvasPerformanceMode(
  value: unknown,
  fallback: CanvasPerformanceMode = "auto",
): CanvasPerformanceMode {
  if (value === "auto" || value === "tablet" || value === "quality") return value;
  return fallback;
}

/**
 * Detect Android or coarse-pointer touch devices where limiting canvas DPR to 1×
 * avoids rendering millions of extra pixels per frame across stacked highway canvases.
 */
export function detectTouchOrAndroidDevice(): boolean {
  if (typeof navigator !== "undefined") {
    const ua = navigator.userAgent || "";
    if (/\bAndroid\b/i.test(ua)) return true;
    const touchPoints = typeof navigator.maxTouchPoints === "number" ? navigator.maxTouchPoints : 0;
    if (
      touchPoints > 0 &&
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: coarse)").matches
    ) {
      return true;
    }
  }
  return false;
}

/** Resolve the safe upper DPR cap for the selected performance mode. */
export function resolveCanvasMaxDpr(
  mode: CanvasPerformanceMode,
  isTouchOrAndroid = detectTouchOrAndroidDevice(),
): number {
  if (mode === "tablet") return 1;
  if (mode === "quality") return 1.5;
  return isTouchOrAndroid ? 1 : 1.5;
}

/** Compute the effective canvas backing-store DPR clamped to a safe GPU fill-rate ceiling. */
export function resolveCanvasDpr(
  mode: CanvasPerformanceMode = "auto",
  devicePixelRatio = typeof window !== "undefined" ? window.devicePixelRatio : 1,
  isTouchOrAndroid = detectTouchOrAndroidDevice(),
): number {
  const raw = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const clamped = Math.min(raw, resolveCanvasMaxDpr(mode, isTouchOrAndroid));
  return Math.max(1, clamped);
}

/** True when running in lightweight Tablet/Android performance profile. */
export function isTabletLiteMode(
  mode: CanvasPerformanceMode,
  isTouchOrAndroid = detectTouchOrAndroidDevice(),
): boolean {
  return mode === "tablet" || (mode === "auto" && isTouchOrAndroid);
}
