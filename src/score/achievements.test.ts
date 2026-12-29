import { describe, expect, it } from "vitest";
import { Scoreboard, type SessionSummary } from "../judge/scoring";
import { ProgressStore, sanitizeProgressSave } from "../learn/progress";
import { LEARN_STORAGE_KEY, type KeyValueStorage } from "../learn/storage";
import { exportAppBackup, parseAppBackup } from "../prefs/backup";
import { defaultGlobalSettings } from "../prefs/globalSettings";
import { EXERCISES } from "../train/library";
import {
  ACHIEVEMENTS,
  buildAchievementViewModels,
  evaluateAchievements,
  filterAchievementViewModels,
} from "./achievements";
import {
  createEmptyProfileStats,
  mergeSessionIntoProfileStats,
  migrateProfileStatsFromLegacy,
} from "./profileStats";

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get: (key) => map.get(key) ?? null,
    set: (key, value) => {
      map.set(key, value);
    },
    remove: (key) => {
      map.delete(key);
    },
  };
}

function makeSummary(overrides: Partial<SessionSummary> = {}): SessionSummary {
  return {
    score: 12000,
    accuracy: 92,
    perfect: 80,
    good: 15,
    poor: 5,
    miss: 0,
    maxCombo: 100,
    averageMs: -4,
    tendency: "no tempo",
    jitterMs: 18,
    maxPerfectStreak: 35,
    pieceStats: {
      kick: { hits: 40, total: 40, perfects: 32 },
      snare: { hits: 30, total: 30, perfects: 25 },
      hihat_closed: { hits: 30, total: 30, perfects: 23 },
    },
    ...overrides,
  };
}

describe("ProfileStats migration, session flushing & Achievements engine", () => {
  it("tracks per-piece hit stats and consecutive Perfect streaks in Scoreboard", () => {
    const board = new Scoreboard();
    board.register("perfect", 2, "kick");
    board.register("perfect", -3, "snare");
    board.register("perfect", 1, "kick");
    board.register("good", 65, "hihat_closed");
    board.register("perfect", 0, "kick");
    board.markMiss("snare");

    const summary = board.summary();
    expect(summary.maxPerfectStreak).toBe(3);
    expect(summary.pieceStats?.kick).toEqual({ hits: 3, total: 3, perfects: 3 });
    expect(summary.pieceStats?.snare).toEqual({ hits: 1, total: 2, perfects: 1 });
    expect(summary.pieceStats?.hihat_closed).toEqual({ hits: 1, total: 1, perfects: 0 });
  });

  it("retroactively migrates legacy profiles without stats/unlockedAchievements using bestRuns, lessons, songs, and practiceDays", () => {
    const legacySave = {
      version: 1,
      activePlayerId: "p1",
      players: [
        {
          id: "p1",
          name: "André",
          avatar: "🥁",
          experienceMode: "adult",
          themeId: "studio-dark",
          kind: "adult",
          createdAt: "2026-01-01T00:00:00.000Z",
          lessons: {
            "u1-l1": { stars: 3, platinum: true, bestAccuracy: 100, attempts: 3, passes: 2, targetPasses: 2, bestBpm: 90, lastBpm: 90 },
            "u1-l2": { stars: 2, bestAccuracy: 86, attempts: 2, passes: 1, targetPasses: 1, bestBpm: 90, lastBpm: 90 },
          },
          songs: {
            "preset:fill_1": {
              full: { stars: 3, bestAccuracy: 95, attempts: 2, passes: 2, targetPasses: 2, bestBpm: 100, lastBpm: 100 },
            },
          },
          bestRuns: {
            "enchor:abc::adult::estepario": {
              score: 50000,
              accuracy: 91,
              maxCombo: 180,
              counts: { perfect: 480, good: 40, bad: 10, miss: 5 },
              playedAt: Date.parse("2026-05-10T15:00:00.000Z"),
            },
            "enchor:def::adult::baqueta": {
              score: 40000,
              accuracy: 100,
              maxCombo: 120,
              counts: { perfect: 120, good: 0, bad: 0, miss: 0 },
              playedAt: Date.parse("2026-05-11T15:00:00.000Z"),
            },
          },
          practiceDays: ["2026-05-08", "2026-05-09", "2026-05-10", "2026-05-11"],
          stickers: [],
          extraStageUnlocked: false,
        },
      ],
    };

    const sanitized = sanitizeProgressSave(legacySave);
    const player = sanitized.players[0]!;
    expect(player.stats.lessonsCompletedCount).toBe(2);
    expect(player.stats.drillsCompletedCount).toBe(1);
    expect(player.stats.uniqueSongsPlayed).toHaveLength(2);
    expect(player.stats.uniqueSongsCompleted90).toHaveLength(2);
    expect(player.stats.uniqueSongsCompleted100).toEqual(["enchor:def"]);
    expect(player.stats.esteparioCompletedSongs).toEqual(["enchor:abc"]);
    expect(player.stats.marathonNotesBest).toBe(535);
    expect(player.stats.maxComboEver).toBe(180);
    expect(player.stats.maxStreakDays).toBe(4);
    expect(player.stats.lastPracticeDate).toBe("2026-05-11");
    expect(player.unlockedAchievements.first_show?.level).toBe(1);
    expect(player.unlockedAchievements.masterpiece?.level).toBe(4);
    expect(player.unlockedAchievements.estepario_survivor?.level).toBe(4);
    expect(player.unlockedAchievements.marathoner?.level).toBe(2);
    expect(player.unlockedAchievements.in_the_groove?.level).toBe(2);
    expect(player.unlockedAchievements.stick_fire?.level).toBe(1);
  });

  it("accumulates sessions, evaluates all special achievements, and preserves them through backup export/import", () => {
    const store = new ProgressStore({
      storage: memoryStorage(),
      now: () => new Date(2026, 4, 15, 22, 30, 0), // 22:30 local -> triggers Sem Acordar os Vizinhos
    });
    const created = store.create("Batera", { experienceMode: "adult" });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const pid = created.player.id;

    // 1. Practice song slow (< 80% speed)
    store.flushSessionStats(pid, {
      kind: "song",
      summary: makeSummary({ accuracy: 78, miss: 5, jitterMs: 30, maxCombo: 40, maxPerfectStreak: 15 }),
      playTimeSec: 120,
      completed: false,
      songId: "song-1",
      playbackRate: 0.7,
    });

    // 2. Finish same song at 100% speed, staffOnly, Estepario, Rock mood, Swiss clock, beat record
    const res2 = store.flushSessionStats(pid, {
      kind: "song",
      summary: makeSummary({
        accuracy: 98,
        perfect: 190,
        good: 9,
        poor: 0,
        miss: 1, // exactly 1 miss with >= 98% -> Dor no Coração!
        maxCombo: 155,
        maxPerfectStreak: 78,
        jitterMs: 16.5,
        averageMs: -3,
        tendency: "no tempo",
      }),
      playTimeSec: 240,
      completed: true,
      songId: "song-1",
      playbackRate: 1.0,
      visualMode: "staff",
      staffOnly: true,
      judgeDifficulty: "estepario",
      rockMoodReached: true,
      beatOwnRecord: true,
    });
    expect(res2).not.toBeNull();
    const unlockedIds = new Set(res2!.newlyUnlocked.map((item) => item.id));
    expect(unlockedIds.has("quiet_neighbors")).toBe(true);
    expect(unlockedIds.has("first_show")).toBe(true);
    expect(unlockedIds.has("steady_hand")).toBe(true);
    expect(unlockedIds.has("slow_to_real")).toBe(true);
    expect(unlockedIds.has("no_training_wheels")).toBe(true);
    expect(unlockedIds.has("in_the_groove")).toBe(true);
    expect(unlockedIds.has("time_sniper")).toBe(true);
    expect(unlockedIds.has("swiss_clock")).toBe(true);
    expect(unlockedIds.has("estepario_survivor")).toBe(true);
    expect(unlockedIds.has("rock_mode")).toBe(true);
    expect(unlockedIds.has("heartbreak")).toBe(true);

    // 3. Complete a song < 40% -> Não Desisto Nunca, plus beat record 2 more times -> Superação
    const res3 = store.flushSessionStats(pid, {
      kind: "song",
      summary: makeSummary({ accuracy: 35, perfect: 10, good: 5, poor: 5, miss: 40, maxCombo: 5, maxPerfectStreak: 3 }),
      playTimeSec: 180,
      completed: true,
      songId: "song-hard",
      beatOwnRecord: true,
    });
    expect(res3!.newlyUnlocked.some((item) => item.id === "never_give_up")).toBe(true);

    const res4 = store.flushSessionStats(pid, {
      kind: "song",
      summary: makeSummary({ accuracy: 100, perfect: 600, good: 0, poor: 0, miss: 0, maxCombo: 600, maxPerfectStreak: 600 }),
      playTimeSec: 3200, // pushes total play time > 1h (3740s) -> Tempo de Banqueta Bronze
      completed: true,
      songId: "song-marathon",
      beatOwnRecord: true,
    });
    const unlocked4 = new Set(res4!.newlyUnlocked.map((item) => item.id));
    expect(unlocked4.has("overcomer")).toBe(true);
    expect(unlocked4.has("masterpiece")).toBe(true);
    expect(unlocked4.has("marathoner")).toBe(true);
    expect(unlocked4.has("stool_time")).toBe(true);

    // 4. Fill drill completion -> Primeira Virada
    const fillDrill = EXERCISES.find((ex) => ex.category === "fills")!;
    const res5 = store.flushSessionStats(pid, {
      kind: "drill",
      summary: makeSummary({ accuracy: 95, miss: 0 }),
      playTimeSec: 30,
      completed: true,
      passed: true,
      songId: `preset:${fillDrill.id}`,
      drillCategory: "fills",
    });
    expect(res5!.newlyUnlocked.some((item) => item.id === "first_fill")).toBe(true);

    // 5. Verify Backup round-trip preserves stats & unlockedAchievements
    const json = exportAppBackup({
      profilesState: store.exportState(),
      globalSettings: defaultGlobalSettings(),
    });
    const parsed = parseAppBackup(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const restored = parsed.data.profiles.players[0]!;
    expect(restored.stats.totalPlayTimeSec).toBeGreaterThan(3600);
    expect(restored.stats.recordBeatsCount).toBe(3);
    expect(restored.unlockedAchievements.overcomer?.level).toBe(3);
    expect(restored.unlockedAchievements.swiss_clock?.level).toBe(4);
  });

  it("evaluates progressive piece, lesson, and habit tiers without ever downgrading unlocked medals", () => {
    const stats = createEmptyProfileStats();
    stats.totalPlayTimeSec = 10.5 * 3600; // 10.5h -> level 3 (Ouro)
    stats.pieceStats.kick = { hits: 12_500, total: 13_000, perfects: 9_000 };
    stats.pieceStats.snare = { hits: 55_000, total: 56_000, perfects: 40_000 };
    stats.pieceStats.hihat_closed = { hits: 10_000, total: 10_500, perfects: 8_000 };
    stats.pieceStats.hihat_open = { hits: 5_500, total: 6_000, perfects: 4_000 };
    stats.lessonsCompletedCount = 50;
    stats.completedDrillCategories = ["grooves"];

    const eval1 = evaluateAchievements(stats, {}, "2026-05-15T12:00:00.000Z");
    expect(eval1.nextUnlocked.stool_time?.level).toBe(3);
    expect(eval1.nextUnlocked.iron_leg?.level).toBe(3);
    expect(eval1.nextUnlocked.skin_breaker?.level).toBe(4);
    expect(eval1.nextUnlocked.hihat_lord?.level).toBe(4);
    expect(eval1.nextUnlocked.dedicated_student?.level).toBe(3);
    expect(eval1.nextUnlocked.fundamentals_master?.level).toBe(3);

    // Lowering stats must NEVER downgrade already unlocked medals
    const empty = createEmptyProfileStats();
    const eval2 = evaluateAchievements(empty, eval1.nextUnlocked, "2026-05-16T12:00:00.000Z");
    expect(eval2.newlyUnlocked).toHaveLength(0);
    expect(eval2.nextUnlocked.skin_breaker?.level).toBe(4);

    // View models & filters cover all 24 achievements cleanly
    expect(ACHIEVEMENTS).toHaveLength(24);
    const vms = buildAchievementViewModels(stats, eval1.nextUnlocked);
    expect(vms).toHaveLength(24);
    const stoolVm = vms.find((v) => v.definition.id === "stool_time")!;
    expect(stoolVm.progressLabel).toBe("10,5h / 25h");
    expect(stoolVm.isCompleted).toBe(false);
    expect(stoolVm.isUnlocked).toBe(true);

    const completed = filterAchievementViewModels(vms, "completed");
    const inProgress = filterAchievementViewModels(vms, "in_progress");
    expect(completed.length + inProgress.length).toBe(24);
    expect(completed.some((v) => v.definition.id === "skin_breaker")).toBe(true);
    expect(completed.some((v) => v.definition.id === "hihat_lord")).toBe(true);
  });

  it("handles empty legacy migration and persists properly via LEARN_STORAGE_KEY", () => {
    const migrated = migrateProfileStatsFromLegacy({
      bestRuns: {},
      lessons: {},
      songs: {},
      practiceDays: [],
      todayIso: "2026-05-15",
    });
    expect(migrated.totalSessions).toBe(0);
    expect(migrated.streakDays).toBe(0);

    const merged = mergeSessionIntoProfileStats(
      migrated,
      {
        kind: "song",
        summary: makeSummary({ jitterMs: 20, averageMs: -5 }),
        playTimeSec: 60,
        completed: true,
        songId: "s1",
      },
      [],
      new Date(2026, 4, 15, 14, 0, 0),
    );
    expect(merged.avgJitterMs).toBe(20);
    expect(merged.avgTimingOffsetMs).toBe(-5);
    expect(merged.streakDays).toBe(1);
    expect(merged.dailyActivity["2026-05-15"]).toBe(1);

    const storage = memoryStorage();
    const store = new ProgressStore({ storage });
    store.create("Test");
    expect(storage.get(LEARN_STORAGE_KEY)).toContain("unlockedAchievements");
  });
});
