import { describe, expect, it } from "vitest";
import { MASCOT_MAX_SIZE, MASCOT_MIN_SIZE, computeViewportLayoutBudget } from "./viewportBudget";

describe("computeViewportLayoutBudget", () => {
  it("protects P0 on portrait smartphones (390x844 and 412x915): no aux sheet, no toggle, edge-dock HUD", () => {
    for (const [width, height] of [
      [390, 844],
      [412, 915],
    ]) {
      const budget = computeViewportLayoutBudget({
        width,
        height,
        mode: "rockband",
        auxSheetWanted: true,
        mascotEnabled: true,
      });

      expect(budget.orientation).toBe("portrait");
      expect(budget.compactHeader).toBe(true);
      expect(budget.canShowAuxSheet).toBe(false);
      expect(budget.showAuxSheetToggle).toBe(false);
      expect(budget.auxSheetVisible).toBe(false);
      expect(budget.visiblePane).toBe("highway");
      expect(budget.hudPlacement).toBe("edge-dock");
      expect(budget.mascotVisible).toBe(false);
      expect(budget.mascotSize).toBe(0);
    }
  });

  it("keeps dedicated full-screen staff mode (P0) always available even on portrait smartphones", () => {
    const budget = computeViewportLayoutBudget({
      width: 390,
      height: 844,
      mode: "staff",
      auxSheetWanted: false,
      mascotEnabled: true,
    });

    expect(budget.visiblePane).toBe("sheet");
    expect(budget.showAuxSheetToggle).toBe(false);
    expect(budget.mascotVisible).toBe(false);
  });

  it("enables 2-column split + toggle + compact header on landscape smartphones (844x390), degrading mascot to edge-dock", () => {
    const split = computeViewportLayoutBudget({
      width: 844,
      height: 390,
      mode: "rockband",
      auxSheetWanted: true,
      mascotEnabled: true,
    });

    expect(split.orientation).toBe("landscape");
    expect(split.compactHeader).toBe(true);
    expect(split.canShowAuxSheet).toBe(true);
    expect(split.showAuxSheetToggle).toBe(true);
    expect(split.auxSheetVisible).toBe(true);
    expect(split.visiblePane).toBe("both");
    expect(split.hudPlacement).toBe("edge-dock");
    expect(split.mascotVisible).toBe(false);

    // User can toggle aux sheet off while keeping toggle button visible; mascot stays edge-dock on 390px tall screen
    const highwayOnly = computeViewportLayoutBudget({
      width: 844,
      height: 390,
      mode: "rockband",
      auxSheetWanted: false,
      mascotEnabled: true,
    });

    expect(highwayOnly.showAuxSheetToggle).toBe(true);
    expect(highwayOnly.auxSheetVisible).toBe(false);
    expect(highwayOnly.visiblePane).toBe("highway");
    expect(highwayOnly.mascotVisible).toBe(false);
  });

  it("enables 2-column split and perspective-corner mascot on landscape tablets (1280x800 and 1366x900)", () => {
    for (const [width, height] of [
      [1280, 800],
      [1366, 900],
    ]) {
      const budget = computeViewportLayoutBudget({
        width,
        height,
        mode: "rockband",
        auxSheetWanted: true,
        mascotEnabled: true,
      });

      expect(budget.orientation).toBe("landscape");
      expect(budget.compactHeader).toBe(false);
      expect(budget.canShowAuxSheet).toBe(true);
      expect(budget.showAuxSheetToggle).toBe(true);
      expect(budget.auxSheetVisible).toBe(true);
      expect(budget.visiblePane).toBe("both");
      expect(budget.hudPlacement).toBe("perspective-corner");
      expect(budget.mascotVisible).toBe(true);
      expect(budget.mascotSize).toBeGreaterThanOrEqual(MASCOT_MIN_SIZE);
      expect(budget.mascotSize).toBeLessThanOrEqual(MASCOT_MAX_SIZE);
    }
  });

  it("disables aux sheet split on portrait tablets (800x1280) while fitting mascot cleanly in the upper-left triangle", () => {
    const budget = computeViewportLayoutBudget({
      width: 800,
      height: 1280,
      mode: "rockband",
      auxSheetWanted: true,
      mascotEnabled: true,
    });

    expect(budget.orientation).toBe("portrait");
    expect(budget.canShowAuxSheet).toBe(false);
    expect(budget.showAuxSheetToggle).toBe(false);
    expect(budget.visiblePane).toBe("highway");
    expect(budget.hudPlacement).toBe("perspective-corner");
    expect(budget.mascotVisible).toBe(true);
    expect(budget.mascotSize).toBeGreaterThanOrEqual(MASCOT_MIN_SIZE);
  });

  it("caps cleanly on desktop and ultrawide (1920x1080 and 2560x1080) and respects mascotEnabled=false", () => {
    const ultrawide = computeViewportLayoutBudget({
      width: 2560,
      height: 1080,
      mode: "rockband",
      auxSheetWanted: true,
      mascotEnabled: true,
    });

    expect(ultrawide.compactHeader).toBe(false);
    expect(ultrawide.visiblePane).toBe("both");
    expect(ultrawide.showAuxSheetToggle).toBe(true);
    expect(ultrawide.hudPlacement).toBe("perspective-corner");
    expect(ultrawide.mascotVisible).toBe(true);
    expect(ultrawide.mascotSize).toBe(MASCOT_MAX_SIZE);

    const adultTheme = computeViewportLayoutBudget({
      width: 2560,
      height: 1080,
      mode: "rockband",
      auxSheetWanted: true,
      mascotEnabled: false,
    });
    expect(adultTheme.mascotVisible).toBe(false);

    const melodics2D = computeViewportLayoutBudget({
      width: 1920,
      height: 1080,
      mode: "melodics",
      auxSheetWanted: true,
      mascotEnabled: true,
    });
    expect(melodics2D.visiblePane).toBe("both");
    expect(melodics2D.mascotVisible).toBe(false);
  });

  it("allows auxiliary sheet (both bottom and side) identically in 3D and 2D, blocking only in dedicated staff or below minimum viewport limits", () => {
    for (const mode of ["rockband", "melodics"] as const) {
      // Landscape tablet: both side and bottom docks are permitted
      const side = computeViewportLayoutBudget({
        width: 1280,
        height: 800,
        mode,
        auxSheetWanted: true,
        sheetDock: "side",
        mascotEnabled: false,
      });
      expect(side.canShowSideSheet).toBe(true);
      expect(side.canShowBottomSheet).toBe(true);
      expect(side.canShowAuxSheet).toBe(true);
      expect(side.showAuxSheetToggle).toBe(true);
      expect(side.visiblePane).toBe("both");

      const bottom = computeViewportLayoutBudget({
        width: 1280,
        height: 800,
        mode,
        auxSheetWanted: true,
        sheetDock: "bottom",
        mascotEnabled: false,
      });
      expect(bottom.canShowSideSheet).toBe(true);
      expect(bottom.canShowBottomSheet).toBe(true);
      expect(bottom.canShowAuxSheet).toBe(true);
      expect(bottom.showAuxSheetToggle).toBe(true);
      expect(bottom.visiblePane).toBe("both");
      expect(bottom.splitColumns).toBe("1fr");

      // Portrait phone: bottom dock fits (390x844), side dock stays blocked to protect P0
      const portraitBottom = computeViewportLayoutBudget({
        width: 390,
        height: 844,
        mode,
        auxSheetWanted: true,
        sheetDock: "bottom",
        mascotEnabled: false,
      });
      expect(portraitBottom.canShowSideSheet).toBe(false);
      expect(portraitBottom.canShowBottomSheet).toBe(true);
      expect(portraitBottom.canShowAuxSheet).toBe(true);
      expect(portraitBottom.visiblePane).toBe("both");

      // Below minimum height for bottom dock (e.g. 500x300): blocked safely
      const tinyBottom = computeViewportLayoutBudget({
        width: 500,
        height: 300,
        mode,
        auxSheetWanted: true,
        sheetDock: "bottom",
        mascotEnabled: false,
      });
      expect(tinyBottom.canShowBottomSheet).toBe(false);
      expect(tinyBottom.canShowAuxSheet).toBe(false);
      expect(tinyBottom.showAuxSheetToggle).toBe(false);
      expect(tinyBottom.visiblePane).toBe("highway");

      // Below minimum width for side dock (e.g. 580x400): blocked safely
      const tinySide = computeViewportLayoutBudget({
        width: 580,
        height: 400,
        mode,
        auxSheetWanted: true,
        sheetDock: "side",
        mascotEnabled: false,
      });
      expect(tinySide.canShowSideSheet).toBe(false);
      expect(tinySide.canShowAuxSheet).toBe(false);
      expect(tinySide.visiblePane).toBe("highway");
    }

    // Dedicated full-screen staff mode blocks auxiliary sheet regardless of dock preference
    for (const sheetDock of ["side", "bottom"] as const) {
      const dedicatedStaff = computeViewportLayoutBudget({
        width: 1280,
        height: 800,
        mode: "staff",
        auxSheetWanted: true,
        sheetDock,
        mascotEnabled: false,
      });
      expect(dedicatedStaff.canShowAuxSheet).toBe(false);
      expect(dedicatedStaff.canShowSideSheet).toBe(false);
      expect(dedicatedStaff.canShowBottomSheet).toBe(false);
      expect(dedicatedStaff.showAuxSheetToggle).toBe(false);
      expect(dedicatedStaff.visiblePane).toBe("sheet");
    }
  });
});
