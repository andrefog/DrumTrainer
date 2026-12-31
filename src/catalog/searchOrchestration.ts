import type { DrumChartHit } from "../enchor/map";
import type { CatalogChart, MusicLookupHit } from "./types";

export type ChartSearchHit =
  | { source: "enchor"; hit: DrumChartHit }
  | { source: "catalog"; hit: CatalogChart };

export type ThreeLayerSearchResult = {
  charts: ChartSearchHit[];
  lookup: MusicLookupHit[];
  enchorError: string | null;
  catalogError: string | null;
  lookupError: string | null;
};

export type ThreeLayerSearchDeps = {
  searchEnchor: (query: string) => Promise<DrumChartHit[]>;
  searchCatalog: (query: string) => Promise<CatalogChart[]>;
  lookupMusic: (query: string) => Promise<MusicLookupHit[]>;
};

function sameSong(title: string, artist: string, otherTitle: string, otherArtist: string): boolean {
  return title.trim().toLowerCase() === otherTitle.trim().toLowerCase()
    && artist.trim().toLowerCase() === otherArtist.trim().toLowerCase();
}

/** Enchor + own catalog in parallel; iTunes lookup when charts are missing or as a secondary list. */
export async function searchThreeLayers(
  query: string,
  deps: ThreeLayerSearchDeps,
): Promise<ThreeLayerSearchResult> {
  const [enchorResult, catalogResult] = await Promise.allSettled([
    deps.searchEnchor(query),
    deps.searchCatalog(query),
  ]);
  const enchorHits = enchorResult.status === "fulfilled" ? enchorResult.value : [];
  const catalogHits = catalogResult.status === "fulfilled" ? catalogResult.value : [];
  const charts: ChartSearchHit[] = [
    ...catalogHits.map((hit) => ({ source: "catalog" as const, hit })),
    ...enchorHits.map((hit) => ({ source: "enchor" as const, hit })),
  ];

  let lookup: MusicLookupHit[] = [];
  let lookupError: string | null = null;
  try {
    lookup = await deps.lookupMusic(query);
  } catch (err) {
    lookupError = err instanceof Error ? err.message : "lookup_failed";
  }

  const unmatched = lookup.filter((song) => {
    const inCatalog = catalogHits.some(
      (chart) =>
        chart.externalTrackId === song.externalTrackId
        || sameSong(chart.title, chart.artist, song.title, song.artist),
    );
    const inEnchor = enchorHits.some((hit) => sameSong(hit.title, hit.artist, song.title, song.artist));
    return !inCatalog && !inEnchor;
  });

  return {
    charts,
    lookup: charts.length === 0 ? lookup : unmatched,
    enchorError: enchorResult.status === "rejected"
      ? (enchorResult.reason instanceof Error ? enchorResult.reason.message : "enchor_failed")
      : null,
    catalogError: catalogResult.status === "rejected"
      ? (catalogResult.reason instanceof Error ? catalogResult.reason.message : "catalog_failed")
      : null,
    lookupError,
  };
}

export function catalogHitMatchesRequest(chart: CatalogChart, externalTrackId: string, title: string, artist: string): boolean {
  return chart.externalTrackId === externalTrackId || sameSong(chart.title, chart.artist, title, artist);
}
