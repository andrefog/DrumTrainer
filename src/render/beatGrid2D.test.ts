import { describe, expect, it } from "vitest";
import { buildMelodicsBeatGridMarkers, type MelodicsBeatMarker } from "./melodics";

describe("2D Melodics vertical beat & measure grid markers", () => {
  it("distinguishes measure downbeats (bar) from internal beats (beat) in 4/4", () => {
    const markers = buildMelodicsBeatGridMarkers({
      beat: 0,
      visibleBeats: 8,
      width: 900,
      hitX: 116,
      beatsPerBar: 4,
    });

    const bars = markers.filter((m) => m.kind === "bar");
    const beats = markers.filter((m) => m.kind === "beat");

    expect(bars.map((m) => ({ beat: m.beat, barNumber: m.barNumber, beatInBar: m.beatInBar }))).toEqual([
      { beat: 0, barNumber: 1, beatInBar: 1 },
      { beat: 4, barNumber: 2, beatInBar: 1 },
      { beat: 8, barNumber: 3, beatInBar: 1 },
    ]);

    expect(beats.map((m) => ({ beat: m.beat, beatInBar: m.beatInBar }))).toEqual([
      { beat: 1, beatInBar: 2 },
      { beat: 2, beatInBar: 3 },
      { beat: 3, beatInBar: 4 },
      { beat: 5, beatInBar: 2 },
      { beat: 6, beatInBar: 3 },
      { beat: 7, beatInBar: 4 },
    ]);

    // Strictly increasing X positions, starting right on hitX for beat 0
    expect(bars[0]!.x).toBe(116);
    for (let i = 1; i < markers.length; i++) {
      expect(markers[i]!.x).toBeGreaterThan(markers[i - 1]!.x);
    }
  });

  it("distinguishes measure downbeats (bar) from internal beats (beat) in 3/4 waltz time", () => {
    const markers = buildMelodicsBeatGridMarkers({
      beat: 0,
      visibleBeats: 6,
      width: 820,
      hitX: 106,
      beatsPerBar: 3,
    });

    const bars = markers.filter((m) => m.kind === "bar");
    const beats = markers.filter((m) => m.kind === "beat");

    expect(bars.map((m) => ({ beat: m.beat, barNumber: m.barNumber, beatInBar: m.beatInBar }))).toEqual([
      { beat: 0, barNumber: 1, beatInBar: 1 },
      { beat: 3, barNumber: 2, beatInBar: 1 },
      { beat: 6, barNumber: 3, beatInBar: 1 },
    ]);

    expect(beats.map((m) => ({ beat: m.beat, beatInBar: m.beatInBar }))).toEqual([
      { beat: 1, beatInBar: 2 },
      { beat: 2, beatInBar: 3 },
      { beat: 4, beatInBar: 2 },
      { beat: 5, beatInBar: 3 },
    ]);
  });

  it("supports variable timeSignatures (4/4 -> 3/4 and 6/8) and reuses scratch buffer cleanly", () => {
    const scratch: MelodicsBeatMarker[] = [];

    // Mixed meter: bar 1 in 4/4 (beats 0..3), bar 2 in 3/4 (beats 4..6), bar 3 in 3/4 (beat 7)
    const mixed = buildMelodicsBeatGridMarkers(
      {
        beat: 0,
        visibleBeats: 7,
        width: 900,
        hitX: 116,
        beatsPerBar: 4,
        timeSignatures: [
          { startBeat: 0, numerator: 4, denominator: 4 },
          { startBeat: 4, numerator: 3, denominator: 4 },
        ],
      },
      scratch,
    );
    expect(mixed).toBe(scratch);
    const mixedBars = mixed.filter((m) => m.kind === "bar");
    expect(mixedBars.map((m) => ({ beat: m.beat, barNumber: m.barNumber }))).toEqual([
      { beat: 0, barNumber: 1 },
      { beat: 4, barNumber: 2 },
      { beat: 7, barNumber: 3 },
    ]);

    // 6/8 compound meter: 6 eighth-note beats per bar (0.5 quarter-note beat step, bar length = 3.0 beats)
    const compound = buildMelodicsBeatGridMarkers(
      {
        beat: 0,
        visibleBeats: 3,
        width: 900,
        hitX: 116,
        beatsPerBar: 6,
        timeSignatures: [{ startBeat: 0, numerator: 6, denominator: 8 }],
      },
      scratch,
    );
    expect(compound).toBe(scratch);
    expect(compound.filter((m) => m.kind === "bar").map((m) => m.beat)).toEqual([0, 3]);
    expect(compound.filter((m) => m.kind === "beat").map((m) => m.beat)).toEqual([
      0.5, 1, 1.5, 2, 2.5,
    ]);
  });
});
