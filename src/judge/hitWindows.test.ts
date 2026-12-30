import { describe, expect, it } from "vitest";
import {
  classifyHitDelta,
  defaultTimingToleranceForExperienceMode,
  defaultTimingToleranceForKind,
  getHitWindows,
  HIT_WINDOWS,
  hitWindowPresetForExperienceMode,
  hitWindowPresetForKind,
  hitWindowPresetForTheme,
  JUDGMENT_DISPLAY,
  TIMING_TOLERANCE_WINDOWS,
} from "./hitWindows";

describe("unified hit windows & configurable timing tolerance (Main Game + Aprender + Treinos)", () => {
  it("enforces exact Normal (Adulto default) boundaries: 45 / 100 / 200 ms", () => {
    const w = getHitWindows("normal");
    expect(w).toEqual({ perfectMs: 45, goodMs: 100, poorMs: 200 });
    expect(getHitWindows("adult")).toEqual(w);

    // Perfeito (<= 45 ms)
    expect(classifyHitDelta(0, "normal")).toBe("perfect");
    expect(classifyHitDelta(45, "normal")).toBe("perfect");
    expect(classifyHitDelta(-45, "normal")).toBe("perfect");

    // Bom (45 < |d| <= 100 ms)
    expect(classifyHitDelta(45.1, "normal")).toBe("good");
    expect(classifyHitDelta(-45.1, "normal")).toBe("good");
    expect(classifyHitDelta(100, "normal")).toBe("good");
    expect(classifyHitDelta(-100, "normal")).toBe("good");

    // Ruim (100 < |d| <= 200 ms)
    expect(classifyHitDelta(100.1, "normal")).toBe("poor");
    expect(classifyHitDelta(-185, "normal")).toBe("poor");
    expect(classifyHitDelta(200, "normal")).toBe("poor");
    expect(classifyHitDelta(-200, "normal")).toBe("poor");

    // Errou (> 200 ms)
    expect(classifyHitDelta(200.1, "normal")).toBe("miss");
    expect(classifyHitDelta(-200.1, "normal")).toBe("miss");
    expect(classifyHitDelta(Number.NaN, "normal")).toBe("miss");
    expect(classifyHitDelta(Number.POSITIVE_INFINITY, "normal")).toBe("miss");
  });

  it("enforces exact Relaxed (Kids default) boundaries: 70 / 135 / 230 ms", () => {
    const w = getHitWindows("relaxed");
    expect(w).toEqual({ perfectMs: 70, goodMs: 135, poorMs: 230 });
    expect(getHitWindows("kid")).toEqual(w);
    expect(HIT_WINDOWS.relaxed.perfectMs).toBeGreaterThan(HIT_WINDOWS.normal.perfectMs);
    expect(HIT_WINDOWS.relaxed.goodMs).toBeGreaterThan(HIT_WINDOWS.normal.goodMs);
    expect(HIT_WINDOWS.relaxed.poorMs).toBeGreaterThan(HIT_WINDOWS.normal.poorMs);

    expect(classifyHitDelta(0, "relaxed")).toBe("perfect");
    expect(classifyHitDelta(-70, "relaxed")).toBe("perfect");
    expect(classifyHitDelta(70.1, "relaxed")).toBe("good");
    expect(classifyHitDelta(-135, "relaxed")).toBe("good");
    expect(classifyHitDelta(135.1, "relaxed")).toBe("poor");
    expect(classifyHitDelta(-230, "relaxed")).toBe("poor");
    expect(classifyHitDelta(230.1, "relaxed")).toBe("miss");
    expect(classifyHitDelta(-230.1, "relaxed")).toBe("miss");
  });

  it("enforces exact Strict (Rigoroso) boundaries: 30 / 70 / 135 ms", () => {
    const w = getHitWindows("strict");
    expect(w).toEqual({ perfectMs: 30, goodMs: 70, poorMs: 135 });
    expect(TIMING_TOLERANCE_WINDOWS.strict).toEqual(w);

    expect(classifyHitDelta(30, "strict")).toBe("perfect");
    expect(classifyHitDelta(-30.1, "strict")).toBe("good");
    expect(classifyHitDelta(70, "strict")).toBe("good");
    expect(classifyHitDelta(-70.1, "strict")).toBe("poor");
    expect(classifyHitDelta(135, "strict")).toBe("poor");
    expect(classifyHitDelta(-135.1, "strict")).toBe("miss");
    expect(classifyHitDelta(-185, "strict")).toBe("miss");
  });

  it("maps themes, experience modes, profile kinds, and PT-BR labels cleanly", () => {
    expect(defaultTimingToleranceForExperienceMode("kids")).toBe("relaxed");
    expect(defaultTimingToleranceForExperienceMode("adult")).toBe("normal");
    expect(defaultTimingToleranceForKind("kid")).toBe("relaxed");
    expect(defaultTimingToleranceForKind("adult")).toBe("normal");

    expect(hitWindowPresetForTheme("kids-sky")).toBe("kid");
    expect(hitWindowPresetForTheme("kids-pink-pop")).toBe("kid");
    expect(hitWindowPresetForTheme("studio-dark")).toBe("adult");
    expect(hitWindowPresetForTheme("studio-light")).toBe("adult");
    expect(hitWindowPresetForExperienceMode("kids")).toBe("kid");
    expect(hitWindowPresetForExperienceMode("adult")).toBe("adult");
    expect(hitWindowPresetForKind("kid")).toBe("kid");
    expect(hitWindowPresetForKind("adult")).toBe("adult");

    expect(JUDGMENT_DISPLAY.perfect.label).toBe("Perfeito");
    expect(JUDGMENT_DISPLAY.good.label).toBe("Bom");
    expect(JUDGMENT_DISPLAY.poor.label).toBe("Ruim");
    expect(JUDGMENT_DISPLAY.miss.label).toBe("Passou");
  });
});
