import { afterEach, describe, expect, it } from "vitest";
import { STARTER_CURRICULUM } from "../learn/content";
import { unitCards } from "../learn/curriculum";
import { buildRoadmapModel } from "../learn/ui/roadmap/roadmapModel";
import { barsFromScore } from "../notation/compact";
import { PRESETS } from "../score/presets";
import { EXERCISES } from "../train/library";
import { buildDrillCatalog } from "../ui/drills/drillsModel";
import type { AppLocale } from "./locales";
import { setActiveLocale, translate } from "./runtime";

const PORTUGUESE_CATALOG_TEXT = [
  "Primeiros Passos",
  "Sequência de caixa",
  "Samba com resposta",
  "Grooves Base",
  "Viradas e Transições",
] as const;

const OTHER_LOCALES: readonly AppLocale[] = ["en", "es", "fr", "de", "ja", "zh-Hans"];

afterEach(() => {
  setActiveLocale("pt-BR");
});

function learnAndPracticeText(): string {
  const roadmap = buildRoadmapModel({
    catalog: STARTER_CURRICULUM,
    cards: unitCards(STARTER_CURRICULUM, {}),
    lessonProgress: {},
    profileName: "Liz",
    streak: { streak: 0, practicedToday: false, totalDays: 0 },
    practiceDays: [],
    ownedStickers: [],
    todayIso: "2026-12-18",
  });
  const drills = buildDrillCatalog(EXERCISES);
  return [
    ...STARTER_CURRICULUM.units.map((unit) => `${unit.title}\n${unit.description}`),
    ...STARTER_CURRICULUM.lessons.map((lesson) => `${lesson.title}\n${lesson.description}`),
    ...roadmap.chapters.map((chapter) => `${chapter.title}\n${chapter.kidsPillLabel}\n${chapter.pillLabel}`),
    ...roadmap.lessons.map((lesson) => lesson.title),
    ...EXERCISES.map((exercise) => `${exercise.title}\n${exercise.score.title}\n${exercise.score.sections[0]?.name ?? ""}`),
    ...drills.map((drill) => drill.title),
  ].join("\n");
}

describe("live catalog copy", () => {
  it("keeps Learn and Practice titles in the active non-Portuguese locale", () => {
    for (const locale of OTHER_LOCALES) {
      setActiveLocale(locale);
      const text = learnAndPracticeText();
      for (const leftover of PORTUGUESE_CATALOG_TEXT) {
        expect(text, `${locale} still shows ${leftover}`).not.toContain(leftover);
      }
    }
  });

  it("updates a loop section name and the Spanish combo suffix after the locale changes", () => {
    setActiveLocale("en");
    expect(PRESETS.groove_verso.sections[0]?.name).toBe("Verse Groove");
    setActiveLocale("es");
    expect(PRESETS.groove_verso.sections[0]?.name).toBe("Groove de estrofa");
    expect(barsFromScore(PRESETS.groove_verso)[0]?.section).toBe("Groove de estrofa");
    expect(`0${translate("x_combo")}`).toBe("0x COMBO!");
  });
});
