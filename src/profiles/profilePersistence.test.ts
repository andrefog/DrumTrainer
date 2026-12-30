import { describe, expect, it } from "vitest";
import { ProgressStore } from "../learn/progress";
import { MemoryStorage } from "../learn/storage";
import { exportAppBackup, parseAppBackup } from "../prefs/backup";
import { defaultGlobalSettings } from "../prefs/globalSettings";
import {
  chordModeToPracticePlayMode,
  defaultPrefs,
  parsePrefs,
  practicePlayModeToChordMode,
  practiceStartModeToWaitStartMode,
  viewModeToVisualMode,
  visualModeToViewMode,
  waitStartModeToPracticeStartMode,
} from "./prefs";

describe("Per-profile Game & Practice preferences persistence + Backup & Restore", () => {
  it("persists gameMetronomeEnabled and practiceMetronomeEnabled independently per profile", () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore({ storage });
    const created = store.create("André", { kind: "adult", experienceMode: "adult", theme: "studio-dark" });
    if (!created.ok) throw new Error("Failed to create profile");
    const id = created.player.id;

    // Toggle Game metronome ON while turning Practice metronome OFF
    store.patchPrefs(id, { gameMetronomeEnabled: true });
    store.patchPrefs(id, { practiceMetronomeEnabled: false });

    const reloaded = new ProgressStore({ storage });
    const prefs = reloaded.players().find((p) => p.id === id)!.prefs;
    expect(prefs.gameMetronomeEnabled).toBe(true);
    expect(prefs.metronome).toBe(true); // legacy alias stays synced with gameMetronomeEnabled
    expect(prefs.practiceMetronomeEnabled).toBe(false);

    // Turning Practice metronome ON must NOT touch Game metronome
    reloaded.patchPrefs(id, { practiceMetronomeEnabled: true });
    reloaded.patchPrefs(id, { gameMetronomeEnabled: false });
    const afterToggle = reloaded.players().find((p) => p.id === id)!.prefs;
    expect(afterToggle.gameMetronomeEnabled).toBe(false);
    expect(afterToggle.metronome).toBe(false);
    expect(afterToggle.practiceMetronomeEnabled).toBe(true);
  });

  it("isolates all practice and display preferences cleanly between two profiles", () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore({ storage });
    const p1 = store.create("André", { kind: "adult", experienceMode: "adult", theme: "studio-dark" });
    const p2 = store.create("Liz", { kind: "kid", experienceMode: "kids", theme: "kids-pink-pop" });
    if (!p1.ok || !p2.ok) throw new Error("Failed to create profiles");

    store.patchPrefs(p1.player.id, {
      gameMetronomeEnabled: false,
      practiceMetronomeEnabled: true,
      practicePlayMode: "free",
      practiceStartMode: "first_hit",
      practiceListenRepeat: true,
      practiceAutoBpm: true,
      practiceDifficulty: "intermediate",
      viewMode: "2d",
      sheetDock: "bottom",
      bottomSheetFlow: "paged",
    });

    store.patchPrefs(p2.player.id, {
      gameMetronomeEnabled: true,
      practiceMetronomeEnabled: false,
      practicePlayMode: "wait",
      practiceStartMode: "countin",
      practiceListenRepeat: false,
      practiceAutoBpm: false,
      practiceDifficulty: "beginner",
      viewMode: "3d",
      sheetDock: "side",
      bottomSheetFlow: "rolling",
    });

    // Reload fresh store from storage and verify strict per-profile isolation
    const reloaded = new ProgressStore({ storage });
    reloaded.select(p1.player.id);
    const a = reloaded.active()!.prefs;
    expect(a.gameMetronomeEnabled).toBe(false);
    expect(a.practiceMetronomeEnabled).toBe(true);
    expect(a.practicePlayMode).toBe("free");
    expect(a.practiceStartMode).toBe("first_hit");
    expect(a.practiceListenRepeat).toBe(true);
    expect(a.practiceAutoBpm).toBe(true);
    expect(a.practiceDifficulty).toBe("intermediate");
    expect(a.viewMode).toBe("2d");
    expect(a.visualMode).toBe("melodics");
    expect(a.sheetDock).toBe("bottom");
    expect(a.bottomSheetFlow).toBe("paged");

    reloaded.select(p2.player.id);
    const b = reloaded.active()!.prefs;
    expect(b.gameMetronomeEnabled).toBe(true);
    expect(b.practiceMetronomeEnabled).toBe(false);
    expect(b.practicePlayMode).toBe("wait");
    expect(b.practiceStartMode).toBe("countin");
    expect(b.practiceListenRepeat).toBe(false);
    expect(b.practiceAutoBpm).toBe(false);
    expect(b.practiceDifficulty).toBe("beginner");
    expect(b.viewMode).toBe("3d");
    expect(b.visualMode).toBe("rockband");
    expect(b.sheetDock).toBe("side");
    expect(b.bottomSheetFlow).toBe("rolling");
  });

  it("round-trips every per-profile practice & display preference through Backup & Restore", () => {
    const sourceStorage = new MemoryStorage();
    const source = new ProgressStore({ storage: sourceStorage });
    const created = source.create("Baterista", { kind: "adult", experienceMode: "adult", theme: "studio-light" });
    if (!created.ok) throw new Error("Failed to create profile");

    source.patchPrefs(created.player.id, {
      gameMetronomeEnabled: true,
      practiceMetronomeEnabled: false,
      practicePlayMode: "free",
      practiceStartMode: "first_hit",
      practiceListenRepeat: true,
      practiceAutoBpm: true,
      practiceDifficulty: "intermediate",
      viewMode: "staff",
      sheetDock: "bottom",
      bottomSheetFlow: "paged",
    });

    const json = exportAppBackup({
      profilesState: source.exportState(),
      globalSettings: defaultGlobalSettings(),
      exportedAt: "2026-12-29T22:00:00.000Z",
    });

    const parsed = parseAppBackup(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error(parsed.error);

    const targetStorage = new MemoryStorage();
    const restored = new ProgressStore({ storage: targetStorage });
    restored.replaceState(parsed.data.profiles);

    const prefs = restored.players()[0]!.prefs;
    expect(prefs.gameMetronomeEnabled).toBe(true);
    expect(prefs.metronome).toBe(true);
    expect(prefs.practiceMetronomeEnabled).toBe(false);
    expect(prefs.practicePlayMode).toBe("free");
    expect(prefs.practiceStartMode).toBe("first_hit");
    expect(prefs.practiceListenRepeat).toBe(true);
    expect(prefs.practiceAutoBpm).toBe(true);
    expect(prefs.practiceDifficulty).toBe("intermediate");
    expect(prefs.viewMode).toBe("staff");
    expect(prefs.visualMode).toBe("staff");
    expect(prefs.sheetDock).toBe("bottom");
    expect(prefs.bottomSheetFlow).toBe("paged");
  });

  it("migrates legacy profiles without new practice fields safely and exposes bidirectional converters", () => {
    const legacy = parsePrefs(
      {
        metronome: true,
        visualMode: "melodics",
      },
      "adult",
    );
    const defaults = defaultPrefs("adult");
    expect(legacy.gameMetronomeEnabled).toBe(true);
    expect(legacy.metronome).toBe(true);
    expect(legacy.practiceMetronomeEnabled).toBe(true);
    expect(legacy.viewMode).toBe("2d");
    expect(legacy.visualMode).toBe("melodics");
    expect(legacy.practicePlayMode).toBe(defaults.practicePlayMode);
    expect(legacy.practiceStartMode).toBe(defaults.practiceStartMode);
    expect(legacy.practiceListenRepeat).toBe(false);
    expect(legacy.practiceAutoBpm).toBe(false);
    expect(legacy.practiceDifficulty).toBe("full");
    expect(legacy.sheetDock).toBe("side");
    expect(legacy.bottomSheetFlow).toBe("rolling");

    // Bidirectional converters
    expect(practicePlayModeToChordMode("wait")).toBe("together");
    expect(practicePlayModeToChordMode("free")).toBe("free");
    expect(chordModeToPracticePlayMode("together")).toBe("wait");
    expect(chordModeToPracticePlayMode("free")).toBe("free");

    expect(practiceStartModeToWaitStartMode("countin")).toBe("count-in");
    expect(practiceStartModeToWaitStartMode("first_hit")).toBe("first-hit");
    expect(waitStartModeToPracticeStartMode("count-in")).toBe("countin");
    expect(waitStartModeToPracticeStartMode("first-hit")).toBe("first_hit");

    expect(viewModeToVisualMode("3d")).toBe("rockband");
    expect(viewModeToVisualMode("2d")).toBe("melodics");
    expect(viewModeToVisualMode("staff")).toBe("staff");
    expect(visualModeToViewMode("rockband")).toBe("3d");
    expect(visualModeToViewMode("melodics")).toBe("2d");
    expect(visualModeToViewMode("staff")).toBe("staff");
  });
});
