import { describe, expect, it, vi } from "vitest";
import type { DrumChartHit } from "../enchor/map";
import { emptySearchNotice, searchThreeLayers } from "./searchOrchestration";
import type { CatalogChart, MusicLookupHit } from "./types";

const enchorHit = {
  md5: "abc",
  title: "Show Me How to Live",
  artist: "Audioslave",
  charter: "Harmonix",
} as DrumChartHit;

const catalogHit: CatalogChart = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Showdown",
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
  title: "Show Me How to Live",
  artist: "Audioslave",
  album: null,
  coverUrl: "https://example.com/cover.jpg",
};

describe("three-layer search orchestration", () => {
  it("queries Enchor and the catalog together and keeps lookup as fallback", async () => {
    const searchEnchor = vi.fn(async () => [enchorHit]);
    const searchCatalog = vi.fn(async () => [catalogHit]);
    const lookupMusic = vi.fn(async () => [
      lookupHit,
      { ...lookupHit, title: "Showdown", artist: "House Band", externalTrackId: "itunes:2" },
    ]);
    const result = await searchThreeLayers("show", { searchEnchor, searchCatalog, lookupMusic });
    expect(searchEnchor).toHaveBeenCalledOnce();
    expect(searchCatalog).toHaveBeenCalledOnce();
    expect(result.charts.map((row) => row.hit.title)).toEqual(["Show Me How to Live", "Showdown"]);
    expect(result.lookup).toEqual([]);
  });

  it("returns the full lookup list when no chart exists", async () => {
    const result = await searchThreeLayers("unknown", {
      searchEnchor: async () => [],
      searchCatalog: async () => [],
      lookupMusic: async () => [{ ...lookupHit, title: "Unknown Track", artist: "Someone" }],
    });
    expect(result.charts).toEqual([]);
    expect(result.lookup).toEqual([{ ...lookupHit, title: "Unknown Track", artist: "Someone" }]);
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
      searchEnchor: async () => enchorDrums,
      searchCatalog: async () => [],
      lookupMusic: async () => [audioslave],
    });
    expect(result.charts).toEqual([]);
    expect(result.lookup).toEqual([audioslave]);
    expect(emptySearchNotice(result)).toBeNull();
  });

  it("keeps Death artist charts and Death title matches, and ignores charter-only hits", async () => {
    const deathChart = {
      md5: "death1",
      title: "Crystal Mountain",
      artist: "Death",
      charter: "Someone",
    } as DrumChartHit;
    const titleChart = {
      md5: "metallica",
      title: "Death Magnetic",
      artist: "Metallica",
      charter: "Harmonix",
    } as DrumChartHit;
    const charterOnly = {
      md5: "charter",
      title: "Alive",
      artist: "Pearl Jam",
      charter: "Death",
    } as DrumChartHit;
    const itunesDeath: MusicLookupHit = {
      externalTrackId: "itunes:9",
      title: "Crystal Mountain",
      artist: "Death",
      album: "Symbolic",
      coverUrl: null,
    };
    const itunesTitle: MusicLookupHit = {
      externalTrackId: "itunes:10",
      title: "Death of a Bachelor",
      artist: "Panic! at the Disco",
      album: null,
      coverUrl: null,
    };
    const result = await searchThreeLayers("Death", {
      searchEnchor: async () => [deathChart, titleChart, charterOnly],
      searchCatalog: async () => [],
      lookupMusic: async () => [itunesDeath, itunesTitle, { ...itunesTitle, title: "Alive", artist: "Pearl Jam", externalTrackId: "itunes:11" }],
    });
    expect(result.charts.map((row) => `${row.hit.artist} — ${row.hit.title}`)).toEqual([
      "Metallica — Death Magnetic",
      "Death — Crystal Mountain",
    ]);
    expect(result.lookup).toEqual([itunesTitle]);
  });

  it("keeps split artist and title hits from Enchor, catalog, and iTunes", async () => {
    const studio = {
      md5: "sandman-studio",
      title: "Enter Sandman",
      artist: "Metallica",
      charter: "Harmonix",
    } as DrumChartHit;
    const live = {
      md5: "sandman-live",
      title: "Enter Sandman (Live)",
      artist: "Metallica",
      charter: "Someone",
    } as DrumChartHit;
    const otherMetallica = {
      md5: "puppets",
      title: "Master of Puppets",
      artist: "Metallica",
      charter: "Harmonix",
    } as DrumChartHit;
    const charterOnly = {
      md5: "charter",
      title: "Alive",
      artist: "Pearl Jam",
      charter: "metallica enter",
    } as DrumChartHit;
    const catalogSandman: CatalogChart = {
      ...catalogHit,
      id: "22222222-2222-4222-8222-222222222222",
      title: "Enter Sandman",
      artist: "Metallica",
    };
    const itunesSandman: MusicLookupHit = {
      externalTrackId: "itunes:enter",
      title: "Enter Sandman",
      artist: "Metallica",
      album: "Metallica",
      coverUrl: null,
    };
    const itunesOther: MusicLookupHit = {
      externalTrackId: "itunes:other",
      title: "Nothing Else Matters",
      artist: "Metallica",
      album: "Metallica",
      coverUrl: null,
    };
    const result = await searchThreeLayers("metallica enter", {
      searchEnchor: async () => [studio, live, otherMetallica, charterOnly],
      searchCatalog: async () => [catalogSandman],
      lookupMusic: async () => [itunesSandman, itunesOther],
    });
    expect(result.charts.map((row) => `${row.source}:${row.hit.artist} — ${row.hit.title}`)).toEqual([
      "catalog:Metallica — Enter Sandman",
      "enchor:Metallica — Enter Sandman",
      "enchor:Metallica — Enter Sandman (Live)",
    ]);
    expect(result.lookup).toEqual([]);

    const reversed = await searchThreeLayers("enter metallica", {
      searchEnchor: async () => [studio, otherMetallica, charterOnly],
      searchCatalog: async () => [],
      lookupMusic: async () => [itunesSandman],
    });
    expect(reversed.charts.map((row) => row.hit.title)).toEqual(["Enter Sandman"]);

    const titleOnly = await searchThreeLayers("enter sandman", {
      searchEnchor: async () => [studio, live, otherMetallica],
      searchCatalog: async () => [],
      lookupMusic: async () => [itunesSandman],
    });
    expect(titleOnly.charts.map((row) => row.hit.title)).toEqual(["Enter Sandman", "Enter Sandman (Live)"]);

    const artistOnly = await searchThreeLayers("metallica", {
      searchEnchor: async () => [studio, otherMetallica],
      searchCatalog: async () => [],
      lookupMusic: async () => [],
    });
    expect(artistOnly.charts.map((row) => row.hit.title)).toEqual(["Enter Sandman", "Master of Puppets"]);
  });

  it("keeps drum charts above unmatched iTunes cards for a split query", async () => {
    const chart = {
      md5: "sandman-studio",
      title: "Enter Sandman",
      artist: "Metallica",
      charter: "Harmonix",
    } as DrumChartHit;
    const itunesCover: MusicLookupHit = {
      externalTrackId: "itunes:cover",
      title: "Enter Sandman",
      artist: "Apocalyptica",
      album: null,
      coverUrl: null,
    };
    const result = await searchThreeLayers("enter sandman", {
      searchEnchor: async () => [chart],
      searchCatalog: async () => [],
      lookupMusic: async () => [itunesCover],
    });
    expect(result.charts).toHaveLength(1);
    expect(result.lookup).toEqual([itunesCover]);
  });

  it("does not treat a lookup failure as an empty successful search", async () => {
    const result = await searchThreeLayers("Show Me How to Live", {
      searchEnchor: async () => [],
      searchCatalog: async () => [],
      lookupMusic: async () => {
        throw new Error("lookup_unavailable");
      },
    });
    expect(result.charts).toEqual([]);
    expect(result.lookup).toEqual([]);
    expect(result.lookupError).toBe("lookup_unavailable");
    expect(emptySearchNotice(result)).toBe("lookup");
  });
});
