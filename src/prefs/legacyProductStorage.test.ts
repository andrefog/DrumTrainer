import { describe, expect, it } from "vitest";
import { LEGACY_PRODUCT_SLUG, PRODUCT_SLUG, legacyStorageKey, readMigratedItem } from "./legacyProductStorage";

describe("legacy product storage keys", () => {
  it("maps corrected keys back to the previous spelling", () => {
    expect(PRODUCT_SLUG).toBe("drumtrainer");
    expect(LEGACY_PRODUCT_SLUG).toBe("drumtrainner");
    expect(legacyStorageKey("drumtrainer.learn.v1")).toBe("drumtrainner.learn.v1");
    expect(legacyStorageKey("drumtrainer-stems")).toBe("drumtrainner-stems");
  });

  it("reads a legacy value once and rewrites it under the corrected key", () => {
    const store = new Map<string, string>([["drumtrainner.learn.v1", "{\"ok\":true}"]]);
    const value = readMigratedItem(
      (key) => store.get(key) ?? null,
      (key, next) => {
        store.set(key, next);
      },
      (key) => {
        store.delete(key);
      },
      "drumtrainer.learn.v1",
    );
    expect(value).toBe("{\"ok\":true}");
    expect(store.get("drumtrainer.learn.v1")).toBe("{\"ok\":true}");
    expect(store.has("drumtrainner.learn.v1")).toBe(false);
  });
});
