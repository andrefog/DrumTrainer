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

const ITUNES_ATTEMPTS = 3;
const ITUNES_RETRY_MS = 180;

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

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function itunesSearchUrl(query: string): URL {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", String(ITUNES_SEARCH_LIMIT));
  url.searchParams.set("term", query);
  return url;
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

async function readItunesPayload(response: Response): Promise<unknown> {
  const text = await response.text();
  return JSON.parse(text) as unknown;
}

export async function lookupItunesSongs(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MusicLookupHit[]> {
  const url = itunesSearchUrl(query);
  let lastError: unknown;
  for (let attempt = 1; attempt <= ITUNES_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0 (compatible; DrumTrainer)",
        },
      });
      if (!response.ok) {
        throw new Error(`itunes_http_${response.status}`);
      }
      return normalizeItunesResults(await readItunesPayload(response));
    } catch (err) {
      lastError = err;
      if (attempt < ITUNES_ATTEMPTS) await wait(ITUNES_RETRY_MS * attempt);
    }
  }
  const reason = lastError instanceof Error ? lastError.message : "itunes_unavailable";
  throw new Error(reason.startsWith("itunes_") ? reason : "itunes_unavailable");
}
