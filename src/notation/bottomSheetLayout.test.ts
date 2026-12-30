import { describe, expect, it } from "vitest";
import { melodicsHitX } from "../render/missedNote";
import { noteX } from "./geometry";
import {
  BOTTOM_ROLLING_ALIGNED_MAX_RATIO,
  BOTTOM_ROLLING_ANCHOR_RATIO,
  computeAligned2DBottomAnchorX,
  computeBottomPageLayout,
  computeBottomStripGeometry,
  computeBottomStripPlayhead,
  resolveBottomPagedFrame,
} from "./bottomSheetLayout";

describe("bottomSheetLayout (horizontal strip Rolling vs. Paged)", () => {
  it("keeps the playhead anchored and translates the horizontal strip continuously in rolling mode", () => {
    const geom = computeBottomStripGeometry({
      viewportW: 1000,
      viewportH: 150,
      baseMeasureW: 240,
      baseSystemH: 120,
      totalMeasures: 16,
      mode: "rolling",
    });

    const atStart = computeBottomStripPlayhead({
      mode: "rolling",
      measureIndex: 0,
      noteOffsetX: 20,
      measureW: geom.measureW,
      measuresPerPage: geom.measuresPerPage,
      viewportW: 1000,
    });
    const later = computeBottomStripPlayhead({
      mode: "rolling",
      measureIndex: 3,
      noteOffsetX: 80,
      measureW: geom.measureW,
      measuresPerPage: geom.measuresPerPage,
      viewportW: 1000,
    });

    expect(atStart.playheadX).toBe(Math.round(1000 * BOTTOM_ROLLING_ANCHOR_RATIO));
    expect(later.playheadX).toBe(atStart.playheadX);
    expect(later.trackTranslateX).toBeLessThan(atStart.trackTranslateX);
  });

  it("fills width cleanly and flips pages only when crossing a line boundary in paged mode", () => {
    const geom = computeBottomStripGeometry({
      viewportW: 1000,
      viewportH: 150,
      baseMeasureW: 240,
      baseSystemH: 120,
      totalMeasures: 16,
      mode: "paged",
    });

    expect(geom.measuresPerPage).toBeGreaterThanOrEqual(2);
    expect(geom.measureW * geom.measuresPerPage).toBeCloseTo(1000, 3);
    expect(geom.systemH).toBeLessThanOrEqual(146);

    const bar0 = computeBottomStripPlayhead({
      mode: "paged",
      measureIndex: 0,
      noteOffsetX: 30,
      measureW: geom.measureW,
      measuresPerPage: geom.measuresPerPage,
      viewportW: 1000,
    });
    const bar1 = computeBottomStripPlayhead({
      mode: "paged",
      measureIndex: 1,
      noteOffsetX: 30,
      measureW: geom.measureW,
      measuresPerPage: geom.measuresPerPage,
      viewportW: 1000,
    });
    const nextPage = computeBottomStripPlayhead({
      mode: "paged",
      measureIndex: geom.measuresPerPage,
      noteOffsetX: 30,
      measureW: geom.measureW,
      measuresPerPage: geom.measuresPerPage,
      viewportW: 1000,
    });

    // Same line: strip stays fixed while needle advances horizontally
    expect(bar0.pageIndex).toBe(0);
    expect(bar1.pageIndex).toBe(0);
    expect(bar1.trackTranslateX).toBe(bar0.trackTranslateX);
    expect(bar1.playheadX).toBeGreaterThan(bar0.playheadX);

    // Crossing line boundary jumps cleanly to page 1 and resets needle to left of page
    expect(nextPage.pageIndex).toBe(1);
    expect(nextPage.trackTranslateX).toBeCloseTo(-1000, 3);
    expect(nextPage.playheadX).toBeCloseTo(bar0.playheadX, 3);
  });

  it("aligns the bottom rolling playhead vertically with the 2D Melodics hit line and clamps safely on narrow viewports", () => {
    const laneRailOffsetPx = 112;
    const stageWidth = 1140;
    const stripViewportW = 1200;
    const expected2DHitX = laneRailOffsetPx + melodicsHitX(stageWidth);

    const anchor = computeAligned2DBottomAnchorX({
      stageWidth,
      laneRailOffsetPx,
      stripViewportW,
    });
    expect(anchor).toBe(expected2DHitX);

    const alignedPos = computeBottomStripPlayhead({
      mode: "rolling",
      measureIndex: 2,
      noteOffsetX: 40,
      measureW: 220,
      measuresPerPage: 5,
      viewportW: stripViewportW,
      rollingAnchorX: anchor,
    });
    expect(alignedPos.playheadX).toBe(expected2DHitX);
    expect(alignedPos.trackTranslateX).toBe(expected2DHitX - (2 * 220 + 40));

    // Narrow viewport (300px strip): safely clamps anchor to <= 45% so upcoming notation stays legible
    const narrowAnchor = computeAligned2DBottomAnchorX({
      stageWidth: 230,
      laneRailOffsetPx: 112,
      stripViewportW: 300,
    });
    expect(narrowAnchor).toBe(Math.round(300 * BOTTOM_ROLLING_ALIGNED_MAX_RATIO));
  });

  it("produces continuous zero-gap page slots fitting within viewportW and flips page cleanly while resetting playheadX", () => {
    const baseMeasureW = 240;
    const baseSystemH = 120;
    const totalMeasures = 15;

    for (const viewportW of [360, 844, 1000, 1280, 1920]) {
      const page0 = computeBottomPageLayout({
        viewportW,
        viewportH: 150,
        baseMeasureW,
        baseSystemH,
        totalMeasures,
        pageIndex: 0,
      });

      expect(page0.slots.length).toBeGreaterThanOrEqual(1);
      expect(page0.totalWidth).toBeLessThanOrEqual(viewportW);

      // 1. Continuous coordinates with zero gaps between consecutive measures
      for (let i = 0; i < page0.slots.length; i++) {
        const slot = page0.slots[i]!;
        if (i === 0) expect(slot.x).toBe(0);
        if (i + 1 < page0.slots.length) {
          expect(slot.x + slot.width).toBe(page0.slots[i + 1]!.x);
        }
        // Aspect ratio of SVG viewBox matches rendered box identically -> zero SVG letterboxing gaps
        expect(slot.viewBoxWidth / baseSystemH).toBeCloseTo(slot.width / page0.systemH, 6);
      }

      // 2. Partial final page also stays strictly within viewportW with continuous coordinates
      const lastPage = computeBottomPageLayout({
        viewportW,
        viewportH: 150,
        baseMeasureW,
        baseSystemH,
        totalMeasures,
        pageIndex: page0.totalPages - 1,
      });
      expect(lastPage.totalWidth).toBeLessThanOrEqual(viewportW);
      for (let i = 0; i + 1 < lastPage.slots.length; i++) {
        expect(lastPage.slots[i]!.x + lastPage.slots[i]!.width).toBe(lastPage.slots[i + 1]!.x);
      }
    }

    // 3. Advancing from last beat of page k to first beat of page k + 1 increments pageIndex and resets playheadX
    const viewportW = 1000;
    const viewportH = 150;
    const page0 = computeBottomPageLayout({
      viewportW,
      viewportH,
      baseMeasureW,
      baseSystemH,
      totalMeasures: 16,
      pageIndex: 0,
    });
    const perPage = page0.measuresPerPage;
    expect(perPage).toBeGreaterThanOrEqual(2);

    const endOfPage0 = resolveBottomPagedFrame({
      measureIndex: perPage - 1,
      beatInBar: 3.5,
      beatsPerBar: 4,
      totalMeasures: 16,
      viewportW,
      viewportH,
      baseMeasureW,
      baseSystemH,
      noteXForMeasure: noteX,
    });
    const startOfPage1 = resolveBottomPagedFrame({
      measureIndex: perPage,
      beatInBar: 0,
      beatsPerBar: 4,
      totalMeasures: 16,
      viewportW,
      viewportH,
      baseMeasureW,
      baseSystemH,
      noteXForMeasure: noteX,
    });
    const startOfPage0 = resolveBottomPagedFrame({
      measureIndex: 0,
      beatInBar: 0,
      beatsPerBar: 4,
      totalMeasures: 16,
      viewportW,
      viewportH,
      baseMeasureW,
      baseSystemH,
      noteXForMeasure: noteX,
    });

    expect(endOfPage0.pageIndex).toBe(0);
    expect(startOfPage1.pageIndex).toBe(1);
    expect(endOfPage0.playheadX).toBeGreaterThan(startOfPage0.playheadX);
    expect(startOfPage1.playheadX).toBeCloseTo(startOfPage0.playheadX, 3);
    expect(startOfPage1.playheadX).toBeLessThan(endOfPage0.playheadX);
  });
});
