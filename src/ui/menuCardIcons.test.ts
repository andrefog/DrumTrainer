import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MENU_ARCHIVE_ICON, MENU_CARD_ICONS, type MenuCardIconId } from "./menuCardIcons";

const EXPECTED_CARD_ICON_IDS: readonly MenuCardIconId[] = [
  "learn",
  "drills",
  "studio",
  "achievements",
  "device",
  "settings",
  "help",
  "switch-profile",
];

describe("MENU_CARD_ICONS and MENU_ARCHIVE_ICON assets", () => {
  it("maps all card icons plus archive and ships valid PNG/WebP assets on disk", () => {
    expect(Object.keys(MENU_CARD_ICONS).sort()).toEqual([...EXPECTED_CARD_ICON_IDS].sort());
    expect(typeof MENU_ARCHIVE_ICON).toBe("string");
    expect(MENU_ARCHIVE_ICON.length).toBeGreaterThan(0);

    const iconsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../assets/menu-icons");
    const publicIconsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/assets/icons");
    const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    // Legacy studio.png must be replaced by studio.webp
    expect(existsSync(path.join(iconsDir, "studio.png"))).toBe(false);

    // Public achievement & kids roadmap icons must be valid PNGs on disk
    for (const fileName of ["menu-achievements-stats.png", "achievement-badge.png"] as const) {
      const target = path.join(publicIconsDir, fileName);
      expect(existsSync(target), `missing public icon asset ${fileName}`).toBe(true);
      const header = readFileSync(target).subarray(0, 8);
      expect(header.equals(pngSignature)).toBe(true);
    }

    const publicRoadmapDir = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../public/assets/roadmap",
    );
    for (const fileName of [
      "lesson-locked.png",
      "lesson-current.png",
      "lesson-star-1.png",
      "lesson-star-2.png",
      "lesson-star-3.png",
      "medal.png",
      "trophy.png",
    ] as const) {
      const target = path.join(publicRoadmapDir, fileName);
      expect(existsSync(target), `missing public roadmap asset ${fileName}`).toBe(true);
      const header = readFileSync(target).subarray(0, 8);
      expect(header.equals(pngSignature)).toBe(true);
    }

    for (const id of [...EXPECTED_CARD_ICON_IDS, "archive"] as const) {
      if (id === "achievements") {
        expect(MENU_CARD_ICONS[id]).toContain("assets/icons/menu-achievements-stats.png");
        continue;
      }
      const webpPath = path.join(iconsDir, `${id}.webp`);
      const pngPath = path.join(iconsDir, `${id}.png`);
      if (existsSync(webpPath)) {
        const header = readFileSync(webpPath).subarray(0, 12);
        expect(header.subarray(0, 4).toString("ascii")).toBe("RIFF");
        expect(header.subarray(8, 12).toString("ascii")).toBe("WEBP");
      } else {
        expect(existsSync(pngPath), `missing icon asset for ${id}`).toBe(true);
        const header = readFileSync(pngPath).subarray(0, 8);
        expect(header.equals(pngSignature)).toBe(true);
      }
    }
  });
});
