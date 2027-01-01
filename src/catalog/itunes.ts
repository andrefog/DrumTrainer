import { matchRank } from "../search/titleMatch";
import { ITUNES_ARTIST_LOOKUP_LIMIT, ITUNES_LOOKUP_MERGE_LIMIT, ITUNES_SEARCH_LIMIT } from "./limits";
import type { MusicLookupHit } from "./types";
import { sanitizeCoverUrl } from "./validate";

type ItunesSong = {
  wrapperType?: unknown;
  artistId?: unknown;
  artistName?: unknown;
  trackId?: unknown;
  trackName?: unknown;
  collectionName?: unknown;
  artworkUrl100?: unknown;
  artworkUrl60?: unknown;
};

const ITUNES_ATTEMPTS = 3;
const ITUNES_RETRY_MS = 180;

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asId(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(Math.trunc(value));
  return asText(value);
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

export function itunesArtistSearchUrl(query: string): URL {
  const url = new URL("https://itunes.apple.com/search");
  url.searchParams.set("entity", "musicArtist");
  url.searchParams.set("limit", "8");
  url.searchParams.set("term", query);
  return url;
}

export function itunesArtistLookupUrl(artistId: string): URL {
  const url = new URL("https://itunes.apple.com/lookup");
  url.searchParams.set("id", artistId);
  url.searchParams.set("entity", "song");
  url.searchParams.set("limit", String(ITUNES_SEARCH_LIMIT));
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

function matchingArtistIds(payload: unknown, query: string): string[] {
  if (!payload || typeof payload !== "object") return [];
  const results = (payload as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  const ids: string[] = [];
  for (const item of results) {
    if (!item || typeof item !== "object") continue;
    const artist = item as ItunesSong;
    const name = asText(artist.artistName);
    const artistId = asId(artist.artistId);
    if (!name || !/^[0-9]{1,20}$/.test(artistId)) continue;
    if (matchRank(query, name) == null) continue;
    if (!ids.includes(artistId)) ids.push(artistId);
    if (ids.length >= ITUNES_ARTIST_LOOKUP_LIMIT) break;
  }
  return ids;
}

function mergeHits(groups: readonly MusicLookupHit[][]): MusicLookupHit[] {
  const seen = new Set<string>();
  const hits: MusicLookupHit[] = [];
  for (const group of groups) {
    for (const hit of group) {
      if (seen.has(hit.externalTrackId)) continue;
      seen.add(hit.externalTrackId);
      hits.push(hit);
      if (hits.length >= ITUNES_LOOKUP_MERGE_LIMIT) return hits;
    }
  }
  return hits;
}

async function readItunesPayload(response: Response): Promise<unknown> {
  const text = await response.text();
  return JSON.parse(text) as unknown;
}

async function probeItunesVariant(
  label: string,
  url: URL,
  headers: Record<string, string>,
  fetchImpl: typeof fetch,
): Promise<void> {
  try {
    const response = await fetchImpl(url, { headers });
    const retryAfter = response.headers.get("retry-after") || "";
    const snippet = (await response.text()).slice(0, 80).replace(/\s+/g, " ");
    console.error("itunes_probe", label, response.status, retryAfter, snippet);
  } catch (err) {
    const message = err instanceof Error ? err.message : "probe_failed";
    console.error("itunes_probe", label, message);
  }
}

async function probeItunesAfterFailure(url: URL, fetchImpl: typeof fetch): Promise<void> {
  const chromeUa =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  await probeItunesVariant("chrome_ua", url, { Accept: "application/json", "User-Agent": chromeUa }, fetchImpl);
  await probeItunesVariant("bare", url, { Accept: "application/json" }, fetchImpl);
  const countryUrl = new URL(url.toString());
  countryUrl.searchParams.set("country", "US");
  await probeItunesVariant("country_us", countryUrl, { Accept: "application/json", "User-Agent": chromeUa }, fetchImpl);
  const wsUrl = new URL("https://itunes.apple.com/WebObjects/MZStoreServices.woa/wa/wsSearch");
  wsUrl.search = url.search;
  await probeItunesVariant("ws_search", wsUrl, { Accept: "application/json", "User-Agent": chromeUa }, fetchImpl);
  const axUrl = new URL("https://ax.itunes.apple.com/WebObjects/MZStoreServices.woa/wa/wsSearch");
  axUrl.search = url.search;
  await probeItunesVariant("ax_ws_search", axUrl, { Accept: "application/json", "User-Agent": chromeUa }, fetchImpl);
  await probeItunesVariant(
    "music_apple",
    new URL("https://music.apple.com/us/search?term=enter%20sandman"),
    { Accept: "text/html", "User-Agent": chromeUa },
    fetchImpl,
  );
  await probeItunesVariant(
    "amp_search",
    new URL("https://amp-api.music.apple.com/v1/catalog/us/search?term=enter%20sandman&types=songs&limit=5"),
    { Accept: "application/json", Origin: "https://music.apple.com", "User-Agent": chromeUa },
    fetchImpl,
  );
}

async function fetchItunesJson(url: URL, fetchImpl: typeof fetch): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= ITUNES_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "Mozilla/5.0 (compatible; DrumTrainer)",
        },
      });
      if (response.status === 429) {
        throw new Error("itunes_http_429");
      }
      if (!response.ok) {
        throw new Error(`itunes_http_${response.status}`);
      }
      return await readItunesPayload(response);
    } catch (err) {
      lastError = err;
      const message = err instanceof Error ? err.message : "";
      if (message === "itunes_http_429" || attempt >= ITUNES_ATTEMPTS) break;
      await wait(ITUNES_RETRY_MS * attempt);
    }
  }
  const reason = lastError instanceof Error ? lastError.message : "itunes_unavailable";
  if (reason === "itunes_http_429" && fetchImpl === fetch) {
    await probeItunesAfterFailure(url, fetchImpl);
  }
  throw new Error(reason.startsWith("itunes_") ? reason : "itunes_unavailable");
}

export async function lookupItunesSongs(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MusicLookupHit[]> {
  const songHits = normalizeItunesResults(await fetchItunesJson(itunesSearchUrl(query), fetchImpl));
  let artistHits: MusicLookupHit[] = [];
  try {
    const artistIds = matchingArtistIds(await fetchItunesJson(itunesArtistSearchUrl(query), fetchImpl), query);
    const lookups = await Promise.all(
      artistIds.map(async (artistId) => normalizeItunesResults(await fetchItunesJson(itunesArtistLookupUrl(artistId), fetchImpl))),
    );
    artistHits = lookups.flat();
  } catch {
    /* Title hits still count when the artist expansion is rate-limited. */
  }
  return mergeHits([songHits, artistHits]);
}
