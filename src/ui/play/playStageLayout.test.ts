import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("PlayStage & WaitModeScreen vertical height propagation (100dvh lock)", () => {
  const waitCss = readFileSync(path.resolve("src/styles/waitMode.css"), "utf8");
  const stageCss = readFileSync(path.resolve("src/ui/play/playStage.css"), "utf8");

  it("propagates 100dvh height from .wm-screen.is-dual through .wm-dual-main to .play-stage and canvas", () => {
    // Regression guard: legacy 3-row grid (`auto auto minmax(0, 1fr)`) collapsed <main> into row 2 (`auto`)
    // once WaitMiniGameHud moved inside PlayStageHud.
    expect(waitCss).not.toContain("grid-template-rows: auto auto minmax(0, 1fr)");
    expect(waitCss).toMatch(
      /\.wm-screen\.is-dual\s*\{[^}]*height:\s*100dvh[^}]*display:\s*flex[^}]*flex-direction:\s*column/s,
    );
    expect(waitCss).toMatch(/\.wm-header\s*\{[^}]*flex:\s*0 0 auto/s);
    expect(waitCss).toMatch(/\.wm-dual-main\s*\{[^}]*flex:\s*1 1 auto[^}]*min-height:\s*0/s);

    expect(stageCss).toMatch(
      /\.play-stage\s*\{[^}]*flex:\s*1 1 auto[^}]*min-height:\s*0[^}]*height:\s*100%/s,
    );
    expect(stageCss).toMatch(/\.play-stage\s+\.stage-split\s*\{[^}]*flex:\s*1 1 auto[^}]*min-height:\s*0/s);
    expect(stageCss).toMatch(
      /\.play-stage\s+\.highway-stage\s*\{[^}]*flex:\s*1 1 auto[^}]*height:\s*100%[^}]*min-height:\s*0/s,
    );
    expect(stageCss).toMatch(
      /\.play-stage\s+\.highway-stage\s*>\s*canvas\s*\{[^}]*width:\s*100%[^}]*height:\s*100%[^}]*display:\s*block/s,
    );
  });

  it("protects pre-start briefing & result cards against clipping on low-height viewports", () => {
    expect(waitCss).toMatch(/\.wm-overlay-backdrop\s*\{[^}]*overflow-y:\s*auto/s);
    expect(waitCss).toMatch(
      /\.wm-briefing-card,\s*\.wm-result-card\s*\{[^}]*max-height:\s*calc\(100% - 24px\)[^}]*overflow-y:\s*auto/s,
    );
  });

  it("paints the kids stage and wait board with theme sky tokens, not the dark 3D road gradient", () => {
    const appCss = readFileSync(path.resolve("src/styles/app.css"), "utf8");
    expect(appCss).toMatch(
      /\[data-experience-mode="kids"\] \.stage-split\s*\{[^}]*--dt-hw-sky-top[^}]*--dt-hw-sky-mid[^}]*--dt-hw-sky-bottom/s,
    );
    expect(appCss).not.toMatch(
      /\[data-experience-mode="kids"\] \.stage-split\s*\{[^}]*--dt-hw-track-/s,
    );
    expect(waitCss).toMatch(
      /\[data-experience-mode="kids"\]\.wm-screen \.wm-board\s*\{[^}]*--dt-hw-sky-top[^}]*--dt-hw-sky-mid[^}]*--dt-hw-sky-bottom/s,
    );
    expect(waitCss).not.toMatch(
      /\[data-experience-mode="kids"\]\.wm-screen \.wm-board\s*\{[^}]*--dt-hw-track-/s,
    );
  });

  it("keeps 2–3 piece 2D practice lane cards proportionally capped and centered without label clipping", () => {
    expect(stageCss).toMatch(
      /\.play-stage\s+\.lane-rail\.is-practice-rail\s+\.wm-dual-piece-row\s+\.wm-piece-cell\s*\{[^}]*max-height:\s*82px[^}]*min-height:\s*44px/s,
    );
  });
});
