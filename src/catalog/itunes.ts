import { ITUNES_SEARCH_LIMIT } from "./limits";
import type { MusicLookupHit } from "./types";
import { sanitizeCoverUrl } from "./validate";

type ItunesSong = {
  trackId?: unknown;
  trackName?: unknown;
  artistName?: unknown;
  collectionName?: unknown;
  artworkUrl100?: unknown;
  artworkUrl60?: unknown;
};

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function httpsArtwork(raw: unknown): string | null {
  const text = asText(raw);
  if (!text) return null;
  const upgraded = text.replace(/^http:\/\//i, "https://");
  const sanitized = sanitizeCoverUrl(upgraded);
  return sanitized === undefined ? null : sanitized;
}

export function normalizeItunesResults(payload: unknown): MusicLookupHit[] {
  if (!payload || typeof payload !== "object") return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  const hits: MusicLookupHit[] = [];
  for (const item of results) {
    if (!item || typeof item !== "object") continue;
    const song = item as ItunesSong;
    const trackId = typeof song.trackId === "number" ? String(song.trackId) : asText(song.trackId);
    const title = asText(song.trackName);
    const artist = asText(song.artistName);
    if (!/^[0-9]{1,20}$/.test(trackId) || !title || !artist) continue;
    hits.push({
      externalTrackId: `itunes:${trackId}`,
      title,
      artist,
      album: asText(song.collectionName) || null,
      coverUrl: httpsArtwork(song.artworkUrl100) ?? httpsArtwork(song.artworkUrl60),
    });
    if (hits.length >= ITUNES_SEARCH_LIMIT) break;
  }
  return hits;
}

export async function lookupItunesSongs(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MusicLookupHit[]> {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", String(ITUNES_SEARCH_LIMIT));
  url.searchParams.set("term", query);
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("itunes_unavailable");
  }
  return normalizeItunesResults(await response.json());
}
