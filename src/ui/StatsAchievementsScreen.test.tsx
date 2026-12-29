import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PlayerProfile } from "../learn/progress";
import { DEFAULT_COLORS } from "../pieces/colors";
import { defaultPrefs } from "../profiles/prefs";
import { createEmptyProfileStats } from "../score/profileStats";
import {
  StatsAchievementsScreen,
  achievementBadgeAssetUrl,
  buildActivityCalendar,
} from "./StatsAchievementsScreen";

function makePlayer(experienceMode: "adult" | "kids"): PlayerProfile {
  const stats = createEmptyProfileStats();
  stats.totalPlayTimeSec = 7.2 * 3600;
  stats.totalNotesHit = 4320;
  stats.totalNotesPlayed = 4800;
  stats.hitCounts = { perfect: 3100, good: 900, poor: 320, miss: 480 };
  stats.totalSessions = 28;
  stats.maxComboEver = 210;
  stats.maxPerfectStreakEver = 42;
  stats.streakDays = 5;
  stats.maxStreakDays = 9;
  stats.avgJitterMs = 19.4;
  stats.avgTimingOffsetMs = -6.2;
  stats.timingSamplesCount = 12;
  stats.uniqueSongsCompleted70 = ["s1", "s2", "s3"];
  stats.uniqueSongsCompleted90 = ["s1", "s2"];
  stats.uniqueSongsCompleted100 = ["s1"];
  stats.pieceStats.kick = { hits: 1400, total: 1500, perfects: 1100 };
  stats.pieceStats.snare = { hits: 1200, total: 1300, perfects: 950 };

  return {
    id: "p-test",
    name: experienceMode === "kids" ? "Liz" : "André",
    avatar: "🥁",
    mascotId: experienceMode === "kids" ? "liz" : "daddy",
    experienceMode,
    themeId: experienceMode === "kids" ? "kids-sky" : "studio-dark",
    kind: experienceMode === "kids" ? "kid" : "adult",
    createdAt: "2026-01-01T00:00:00.000Z",
    prefs: defaultPrefs(experienceMode === "kids" ? "kid" : "adult"),
    lessons: {
      l1: {
        stars: 3,
        platinum: true,
        bestAccuracy: 100,
        attempts: 2,
        passes: 2,
        targetPasses: 2,
        bestBpm: 90,
        lastBpm: 90,
      },
    },
    songs: {},
    bestRuns: {},
    practiceDays: ["2026-05-14", "2026-05-15"],
    stickers: ["first-star", "streak-3"],
    extraStageUnlocked: false,
    stats,
    unlockedAchievements: {
      stool_time: { unlockedAt: "2026-05-14T10:00:00.000Z", level: 2 },
      first_show: { unlockedAt: "2026-05-10T10:00:00.000Z", level: 1 },
    },
  };
}

describe("StatsAchievementsScreen", () => {
  it("builds 30-day and 90-day calendar grids with accurate activity intensity levels", () => {
    const today = new Date(2026, 4, 15);
    const cells30 = buildActivityCalendar(
      30,
      ["2026-05-14"],
      { "2026-05-15": 6, "2026-05-13": 2 },
      today,
    );
    expect(cells30).toHaveLength(30);
    expect(cells30[cells30.length - 1]?.iso).toBe("2026-05-15");
    expect(cells30[cells30.length - 1]?.isToday).toBe(true);
    expect(cells30[cells30.length - 1]?.level).toBe(3);
    expect(cells30[cells30.length - 2]?.level).toBe(1);
    expect(cells30[cells30.length - 3]?.level).toBe(2);

    const cells90 = buildActivityCalendar(90, [], {}, today);
    expect(cells90).toHaveLength(90);
  });

  it("renders Adult Estatísticas tab with banner badge, KPI cards, stacked distribution colors, Rhythmic Signature, and Piece X-Ray", () => {
    const html = renderToStaticMarkup(
      <StatsAchievementsScreen
        player={makePlayer("adult")}
        experienceMode="adult"
        colors={DEFAULT_COLORS}
        initialTab="stats"
        onBack={() => {}}
      />,
    );

    expect(html).toContain('data-screen="stats-achievements"');
    expect(html).toContain(`src="${achievementBadgeAssetUrl()}"`);
    expect(html).toContain("Conquistas &amp; Estatísticas");
    expect(html).toContain("Seu progresso, medalhas e histórico musical");
    expect(html).toContain("Tempo total de prática");
    expect(html).toContain("7h 12m");
    expect(html).toContain("Distribuição de notas");
    expect(html).toContain("#4ade80");
    expect(html).toContain("#fbbf24");
    expect(html).toContain("#fb923c");
    expect(html).toContain("#f87171");
    expect(html).toContain('data-rhythmic-signature="1"');
    expect(html).toContain("19,4 ms");
    expect(html).toContain('data-piece-xray="1"');
    expect(html).toContain("Bumbo");
    expect(html).toContain("Caixa");
  });

  it("renders Kids Estatísticas tab with large visual highlights and hides technical ms/jitter breakdown", () => {
    const html = renderToStaticMarkup(
      <StatsAchievementsScreen
        player={makePlayer("kids")}
        experienceMode="kids"
        colors={DEFAULT_COLORS}
        initialTab="stats"
        onBack={() => {}}
      />,
    );

    expect(html).toContain('data-experience-mode="kids"');
    expect(html).toContain('data-kids-stats-highlights="1"');
    expect(html).toContain("Figurinhas");
    expect(html).toContain("Sua Bateria em Números");
    expect(html).not.toContain('data-rhythmic-signature="1"');
    expect(html).not.toContain('data-piece-xray="1"');
  });

  it("renders Conquistas tab with all 5 categories, progress bars, tier badges, and filter buttons", () => {
    const html = renderToStaticMarkup(
      <StatsAchievementsScreen
        player={makePlayer("adult")}
        experienceMode="adult"
        colors={DEFAULT_COLORS}
        initialTab="achievements"
        onBack={() => {}}
      />,
    );

    expect(html).toContain('data-active-tab="achievements"');
    expect(html).toContain("Tempo &amp; Hábito");
    expect(html).toContain("Músicas");
    expect(html).toContain("Precisão");
    expect(html).toContain("Estudo &amp; Peças");
    expect(html).toContain("Extras &amp; Zueira");
    expect(html).toContain("Tempo de Banqueta");
    expect(html).toContain("7,2h / 10h");
    expect(html).toContain("Prata");
    expect(html).toContain("Concluído");
    expect(html).toContain("Todas (24)");
    expect(html).toContain("Em progresso");
    expect(html).toContain("Concluídas");
  });
});
