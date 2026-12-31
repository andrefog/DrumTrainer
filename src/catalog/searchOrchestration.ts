import type { DrumChartHit } from "../enchor/map";
import { rankSongs } from "../search/titleMatch";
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

export type EmptySearchNotice = "lookup" | "enchor" | "not_found";

function sameSong(title: string, artist: string, otherTitle: string, otherArtist: string): boolean {
  return title.trim().toLowerCase() === otherTitle.trim().toLowerCase()
    && artist.trim().toLowerCase() === otherArtist.trim().toLowerCase();
}

function chartFields(row: ChartSearchHit): { title: string; artist: string } {
  return { title: row.hit.title, artist: row.hit.artist };
}

function rankChartHits(query: string, rows: readonly ChartSearchHit[]): ChartSearchHit[] {
  return rankSongs(
    query,
    rows.map((row) => ({ ...chartFields(row), row })),
  ).map((item) => item.row);
}

/** Empty successful search vs a lookup failure must stay distinguishable. */
export function emptySearchNotice(result: ThreeLayerSearchResult): EmptySearchNotice | null {
  if (result.charts.length > 0 || result.lookup.length > 0) return null;
  if (result.lookupError) return "lookup";
  if (result.enchorError) return "enchor";
  return "not_found";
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
  const charts = rankChartHits(query, [
    ...catalogHits.map((hit) => ({ source: "catalog" as const, hit })),
    ...enchorHits.map((hit) => ({ source: "enchor" as const, hit })),
  ]);

  let lookup: MusicLookupHit[] = [];
  let lookupError: string | null = null;
  try {
    lookup = rankSongs(query, await deps.lookupMusic(query));
  } catch (err) {
    lookupError = err instanceof Error ? err.message : "lookup_failed";
  }

  const unmatched = lookup.filter((song) => {
    const inCatalog = charts.some(
      (row) =>
        row.source === "catalog"
        && (
          row.hit.externalTrackId === song.externalTrackId
          || sameSong(row.hit.title, row.hit.artist, song.title, song.artist)
        ),
    );
    const inEnchor = charts.some(
      (row) => row.source === "enchor" && sameSong(row.hit.title, row.hit.artist, song.title, song.artist),
    );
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
