import { describe, expect, it, vi } from "vitest";
import type { DrumChartHit } from "../enchor/map";
import { rankTitles } from "../search/titleMatch";
import { searchThreeLayers } from "./searchOrchestration";
import type { CatalogChart, MusicLookupHit } from "./types";

const enchorHit = {
  md5: "abc",
  title: "Show Me How to Live",
  artist: "Audioslave",
} as DrumChartHit;

const catalogHit: CatalogChart = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Custom Song",
  artist: "House Band",
  album: null,
  coverUrl: null,
  bpm: 120,
  difficulties: null,
  fileFormat: "sng",
  externalTrackId: null,
  createdAt: "2026-12-31T00:00:00.000Z",
};

const lookupHit: MusicLookupHit = {
  externalTrackId: "itunes:1",
  title: "Unknown Track",
  artist: "Someone",
  album: null,
  coverUrl: "https://example.com/cover.jpg",
};

describe("three-layer search orchestration", () => {
  it("queries Enchor and the catalog together and keeps lookup as fallback", async () => {
    const searchEnchor = vi.fn(async () => [enchorHit]);
    const searchCatalog = vi.fn(async () => [catalogHit]);
    const lookupMusic = vi.fn(async () => [lookupHit, { ...lookupHit, title: "Custom Song", artist: "House Band", externalTrackId: "itunes:2" }]);
    const result = await searchThreeLayers("show", { searchEnchor, searchCatalog, lookupMusic });
    expect(searchEnchor).toHaveBeenCalledOnce();
    expect(searchCatalog).toHaveBeenCalledOnce();
    expect(result.charts.map((row) => row.source)).toEqual(["catalog", "enchor"]);
    expect(result.lookup).toEqual([lookupHit]);
  });

  it("returns the full lookup list when no chart exists", async () => {
    const result = await searchThreeLayers("missing", {
      searchEnchor: async () => [],
      searchCatalog: async () => [],
      lookupMusic: async () => [lookupHit],
    });
    expect(result.charts).toEqual([]);
    expect(result.lookup).toEqual([lookupHit]);
  });

  it("falls back to iTunes when Enchor drums hits fail the title ranker", async () => {
    const query = "show me how to live";
    const enchorDrums = [{ md5: "menitrust", title: "Show Me How", artist: "Men I Trust" } as DrumChartHit];
    const audioslave: MusicLookupHit = {
      externalTrackId: "itunes:208294773",
      title: "Show Me How to Live",
      artist: "Audioslave",
      album: "Audioslave",
      coverUrl: "https://example.com/audioslave.jpg",
    };
    const result = await searchThreeLayers(query, {
      searchEnchor: async () => rankTitles(query, enchorDrums),
      searchCatalog: async () => [],
      lookupMusic: async () => [audioslave],
    });
    expect(rankTitles(query, enchorDrums)).toEqual([]);
    expect(result.charts).toEqual([]);
    expect(result.lookup).toEqual([audioslave]);
  });
});
