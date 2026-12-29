/**
 * Pure geometry and playhead-projection helpers for the bottom-docked single-line
 * horizontal sheet strip (Rolling continuous mode vs. Fixed paged-line mode).
 * Zero DOM reads — safe inside 60fps requestAnimationFrame loops and Vitest.
 */

import type { BottomSheetFlow } from "../prefs/uiPrefs";
import { melodicsHitX } from "../render/missedNote";

export const BOTTOM_ROLLING_ANCHOR_RATIO = 0.22;
export const BOTTOM_ROLLING_ANCHOR_MIN_PX = 64;
export const BOTTOM_ROLLING_ANCHOR_MAX_PX = 220;
export const BOTTOM_ROLLING_ALIGNED_MAX_RATIO = 0.45;
export const BOTTOM_MIN_MEASURE_W = 148;

/**
 * Computes the horizontal playhead anchor X (in strip-viewport px) that vertically aligns
 * the bottom rolling auxiliary staff with the 2D Melodics Hit Line (`melodicsHitX(stageWidth)`),
 * safely clamped on very narrow screens so upcoming notation always retains comfortable lookahead.
 */
export function computeAligned2DBottomAnchorX(input: {
  stageWidth: number;
  laneRailOffsetPx: number;
  stripViewportW: number;
}): number | null {
  if (input.stageWidth < 120 || input.stripViewportW < 200) return null;
  const rawX = Math.round(Math.max(0, input.laneRailOffsetPx) + melodicsHitX(input.stageWidth));
  const maxSafeX = Math.max(
    BOTTOM_ROLLING_ANCHOR_MIN_PX,
    Math.round(input.stripViewportW * BOTTOM_ROLLING_ALIGNED_MAX_RATIO),
  );
  return Math.max(BOTTOM_ROLLING_ANCHOR_MIN_PX, Math.min(maxSafeX, rawX));
}

export type BottomStripGeometry = {
  /** Number of full measures visible side-by-side per page in `paged` mode. */
  readonly measuresPerPage: number;
  /** Rendered pixel width of each measure in the horizontal strip. */
  readonly measureW: number;
  /** Rendered pixel height of each measure SVG (fits container cleanly with zero vertical scroll). */
  readonly systemH: number;
  /** Scale factor applied relative to `baseMeasureW`. */
  readonly scale: number;
  /** Total horizontal track width for all measures. */
  readonly trackWidth: number;
};

export function computeBottomStripGeometry(input: {
  viewportW: number;
  viewportH: number;
  baseMeasureW: number;
  baseSystemH: number;
  totalMeasures: number;
  mode: BottomSheetFlow;
}): BottomStripGeometry {
  const safeW = Math.max(200, input.viewportW);
  const safeH = Math.max(96, input.viewportH);
  const baseW = Math.max(120, input.baseMeasureW);
  const baseH = Math.max(80, input.baseSystemH);
  const count = Math.max(1, input.totalMeasures);

  const verticalScale = Math.max(0.58, Math.min(1.18, (safeH - 6) / baseH));
  const scaledNaturalW = Math.max(BOTTOM_MIN_MEASURE_W, Math.round(baseW * verticalScale));
  const measuresPerPage = Math.max(1, Math.floor(safeW / scaledNaturalW));

  const measureW =
    input.mode === "paged"
      ? safeW / measuresPerPage
      : scaledNaturalW;
  const scale = measureW / baseW;
  const systemH = Math.max(86, Math.min(safeH - 4, Math.round(baseH * verticalScale)));

  return {
    measuresPerPage,
    measureW,
    systemH,
    scale,
    trackWidth: count * measureW,
  };
}

export type BottomStripPlayheadTransform = {
  /** Horizontal CSS translateX (px) applied to the horizontal measure strip. */
  readonly trackTranslateX: number;
  /** Horizontal CSS X coordinate (px) of the visible playhead line inside the strip viewport. */
  readonly playheadX: number;
  /** Active 0-based page index (used in `paged` mode). */
  readonly pageIndex: number;
};

export function computeBottomStripPlayhead(input: {
  mode: BottomSheetFlow;
  measureIndex: number;
  noteOffsetX: number;
  measureW: number;
  measuresPerPage: number;
  viewportW: number;
  /** Optional explicit rolling hit-line X (px) to align vertically with the 2D Melodics hit line. */
  rollingAnchorX?: number | null;
}): BottomStripPlayheadTransform {
  const safeW = Math.max(200, input.viewportW);
  const safeMeasureW = Math.max(1, input.measureW);
  const safeMeasure = Math.max(0, Math.floor(input.measureIndex));
  const perPage = Math.max(1, Math.floor(input.measuresPerPage));

  if (input.mode === "rolling") {
    const defaultHitX = Math.max(
      BOTTOM_ROLLING_ANCHOR_MIN_PX,
      Math.min(BOTTOM_ROLLING_ANCHOR_MAX_PX, Math.round(safeW * BOTTOM_ROLLING_ANCHOR_RATIO)),
    );
    const maxAlignedX = Math.max(
      BOTTOM_ROLLING_ANCHOR_MIN_PX,
      Math.round(safeW * BOTTOM_ROLLING_ALIGNED_MAX_RATIO),
    );
    const hitX =
      input.rollingAnchorX != null && Number.isFinite(input.rollingAnchorX)
        ? Math.max(BOTTOM_ROLLING_ANCHOR_MIN_PX, Math.min(maxAlignedX, Math.round(input.rollingAnchorX)))
        : defaultHitX;
    const contentPlayheadX = safeMeasure * safeMeasureW + input.noteOffsetX;
    return {
      trackTranslateX: hitX - contentPlayheadX,
      playheadX: hitX,
      pageIndex: Math.floor(safeMeasure / perPage),
    };
  }

  // Fixed paged-line mode: keep the current line of measures completely static while the needle
  // sweeps across it, then jump automatically to the next page when crossing the line boundary.
  const pageIndex = Math.floor(safeMeasure / perPage);
  const colInPage = safeMeasure - pageIndex * perPage;
  const trackTranslateX = -(pageIndex * perPage * safeMeasureW);
  const playheadX = colInPage * safeMeasureW + input.noteOffsetX;
  return {
    trackTranslateX,
    playheadX,
    pageIndex,
  };
}

export type BottomPageMeasureSlot = {
  /** 0-based index inside `layout.measures`. */
  readonly measureIndex: number;
  /** Exact horizontal pixel X inside the page (`slots[i].x + slots[i].width === slots[i+1].x`). */
  readonly x: number;
  /** Exact rendered CSS pixel width of this measure on the current page. */
  readonly width: number;
  /**
   * Matching SVG `viewBox` width (`width / verticalScale`) so `viewBoxWidth / baseSystemH`
   * equals `width / systemH` identically — eliminating `preserveAspectRatio` letterboxing gaps.
   */
  readonly viewBoxWidth: number;
};

export type BottomPageLayout = {
  readonly pageIndex: number;
  readonly totalPages: number;
  readonly measuresPerPage: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly slots: readonly BottomPageMeasureSlot[];
  /** Sum of rendered measure widths on this page (always `<= viewportW`). */
  readonly totalWidth: number;
  readonly systemH: number;
  readonly verticalScale: number;
};

/**
 * Pure single-page layout calculator for the bottom-docked fixed-line (`paged`) staff.
 * Slices only the active page's measures and distributes integer pixel widths so:
 * 1. Consecutive measures abut with zero gap (`slots[i].x + slots[i].width === slots[i+1].x`).
 * 2. `totalWidth <= viewportW` (zero horizontal scrollbar / overflow).
 * 3. Each measure's SVG `viewBoxWidth` matches its rendered aspect ratio (zero letterboxing).
 */
export function computeBottomPageLayout(input: {
  viewportW: number;
  viewportH: number;
  baseMeasureW: number;
  baseSystemH: number;
  totalMeasures: number;
  pageIndex: number;
}): BottomPageLayout {
  const safeW = Math.max(200, Math.floor(input.viewportW));
  const safeH = Math.max(96, input.viewportH);
  const baseW = Math.max(120, input.baseMeasureW);
  const baseH = Math.max(80, input.baseSystemH);
  const total = Math.max(0, Math.floor(input.totalMeasures));

  const rawScale = Math.max(0.58, Math.min(1.18, (safeH - 6) / baseH));
  const systemH = Math.max(86, Math.min(safeH - 4, Math.round(baseH * rawScale)));
  const verticalScale = systemH / baseH;
  const scaledNaturalW = Math.max(BOTTOM_MIN_MEASURE_W, Math.round(baseW * verticalScale));
  const measuresPerPage = Math.max(1, Math.floor(safeW / scaledNaturalW));
  const totalPages = Math.max(1, Math.ceil(Math.max(1, total) / measuresPerPage));
  const pageIndex = Math.max(0, Math.min(totalPages - 1, Math.floor(input.pageIndex)));

  const startIndex = pageIndex * measuresPerPage;
  const endIndex = Math.min(total, startIndex + measuresPerPage);
  const visibleCount = Math.max(0, endIndex - startIndex);

  const baseSlotW = Math.floor(safeW / measuresPerPage);
  const remainder = visibleCount === measuresPerPage ? safeW - baseSlotW * measuresPerPage : 0;

  const slots: BottomPageMeasureSlot[] = [];
  let cursorX = 0;
  for (let col = 0; col < visibleCount; col++) {
    const width = baseSlotW + (col < remainder ? 1 : 0);
    slots.push({
      measureIndex: startIndex + col,
      x: cursorX,
      width,
      viewBoxWidth: width / verticalScale,
    });
    cursorX += width;
  }

  return {
    pageIndex,
    totalPages,
    measuresPerPage,
    startIndex,
    endIndex,
    slots,
    totalWidth: cursorX,
    systemH,
    verticalScale,
  };
}

export type BottomPagedFrame = {
  readonly page: BottomPageLayout;
  readonly pageIndex: number;
  /** Horizontal X coordinate (px) of the pink playhead needle within the active static page. */
  readonly playheadX: number;
};

/**
 * Resolves the active page and exact playhead needle X coordinate for a given musical position
 * in fixed-line (`paged`) mode — flipping cleanly from page `k` to `k + 1` and resetting
 * `playheadX` to the start of the first measure on the new line.
 */
export function resolveBottomPagedFrame(input: {
  measureIndex: number;
  beatInBar: number;
  beatsPerBar: number;
  totalMeasures: number;
  viewportW: number;
  viewportH: number;
  baseMeasureW: number;
  baseSystemH: number;
  noteXForMeasure: (beatInBar: number, beatsPerBar: number, viewBoxWidth: number) => number;
}): BottomPagedFrame {
  const probe = computeBottomPageLayout({
    viewportW: input.viewportW,
    viewportH: input.viewportH,
    baseMeasureW: input.baseMeasureW,
    baseSystemH: input.baseSystemH,
    totalMeasures: input.totalMeasures,
    pageIndex: 0,
  });
  const maxMeasure = Math.max(0, input.totalMeasures - 1);
  const clampedMeasure = Math.max(0, Math.min(maxMeasure, Math.floor(input.measureIndex)));
  const pageIndex = Math.floor(clampedMeasure / probe.measuresPerPage);
  const page =
    pageIndex === 0
      ? probe
      : computeBottomPageLayout({
          viewportW: input.viewportW,
          viewportH: input.viewportH,
          baseMeasureW: input.baseMeasureW,
          baseSystemH: input.baseSystemH,
          totalMeasures: input.totalMeasures,
          pageIndex,
        });

  const col = clampedMeasure - page.startIndex;
  const slot = page.slots[col] ?? page.slots[0];
  if (!slot) {
    return { page, pageIndex, playheadX: 0 };
  }
  const localNoteX = input.noteXForMeasure(input.beatInBar, input.beatsPerBar, slot.viewBoxWidth);
  const playheadX = slot.x + localNoteX * page.verticalScale;
  return { page, pageIndex, playheadX };
}
