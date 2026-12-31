import { describe, expect, it } from "vitest";
import { placeFlagMenu } from "./flagMenuPosition";

describe("flag menu position", () => {
  it("keeps a left-edge phone menu fully inside the screen", () => {
    const box = placeFlagMenu(
      { left: 14, right: 58, bottom: 62 },
      { width: 390, height: 844 },
      "right",
    );
    expect(box.left).toBeGreaterThanOrEqual(8);
    expect(box.left + box.width).toBeLessThanOrEqual(390 - 8);
    expect(box.width).toBeGreaterThanOrEqual(160);
  });

  it("keeps a desktop menu aligned to the trigger and inside the viewport", () => {
    const box = placeFlagMenu(
      { left: 980, right: 1024, bottom: 72 },
      { width: 1280, height: 800 },
      "right",
    );
    expect(box.left).toBe(1024 - box.width);
    expect(box.left + box.width).toBeLessThanOrEqual(1280 - 8);
    expect(box.top).toBe(80);
  });
});
