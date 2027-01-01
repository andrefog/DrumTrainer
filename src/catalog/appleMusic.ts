import { ITUNES_SEARCH_LIMIT } from "./limits";
import type { MusicLookupHit } from "./types";
import { sanitizeCoverUrl } from "./validate";

const MUSIC_ORIGIN = "https://music.apple.com";
const AMP_ORIGIN = "https://amp-api.music.apple.com";
const TOKEN_REFRESH_MARGIN_S = 3600;
const SCRIPT_RE = /\/assets\/index[~-][^"' ]+\.js/;
const JWT_RE = /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g;
const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

type CachedToken = {
  value: string;
  refreshAt: number;
};

let cachedToken: CachedToken | null = null;

type AmpSong = {
  id?: unknown;
  attributes?: {
    name?: unknown;
    artistName?: unknown;
    albumName?: unknown;
    artwork?: { url?: unknown };
  };
};

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function decodeJwtPayload(token: string): { iss?: unknown; exp?: unknown } | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const padded = part.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (part.length % 4)) % 4);
    return JSON.parse(atob(padded)) as { iss?: unknown; exp?: unknown };
  } catch {
    return null;
  }
}

export function extractAppleMusicScriptPath(html: string): string | null {
  return SCRIPT_RE.exec(html)?.[0] ?? null;
}

export function extractAppleMusicToken(js: string): string | null {
  const matches = js.match(JWT_RE) ?? [];
  for (const token of matches) {
    const payload = decodeJwtPayload(token);
    if (payload?.iss === "AMPWebPlay") return token;
  }
  return matches[0] ?? null;
}

function artworkUrl(raw: unknown): string | null {
  const template = asText(raw);
  if (!template) return null;
  const filled = template
    .replaceAll("{w}", "100")
    .replaceAll("{h}", "100")
    .replaceAll("{f}", "jpg")
    .replaceAll("{c}", "bb");
  const sanitized = sanitizeCoverUrl(filled.replace(/^http:\/\//i, "https://"));
  return sanitized === undefined ? null : sanitized;
}

export function normalizeAppleMusicSongs(payload: unknown): MusicLookupHit[] {
  if (!payload || typeof payload !== "object") return [];
  const songs = (payload as { results?: { songs?: { data?: unknown } } }).results?.songs?.data;
  if (!Array.isArray(songs)) return [];
  const hits: MusicLookupHit[] = [];
  for (const item of songs) {
    if (!item || typeof item !== "object") continue;
    const song = item as AmpSong;
    const trackId = asText(song.id);
    const title = asText(song.attributes?.name);
    const artist = asText(song.attributes?.artistName);
    if (!/^[0-9]{1,20}$/.test(trackId) || !title || !artist) continue;
    hits.push({
      externalTrackId: `itunes:${trackId}`,
      title,
      artist,
      album: asText(song.attributes?.albumName) || null,
      coverUrl: artworkUrl(song.attributes?.artwork?.url),
    });
    if (hits.length >= ITUNES_SEARCH_LIMIT) break;
  }
  return hits;
}

async function fetchText(url: string, fetchImpl: typeof fetch, accept: string): Promise<string> {
  const response = await fetchImpl(url, {
    headers: {
      Accept: accept,
      "User-Agent": CHROME_UA,
    },
  });
  if (!response.ok) {
    throw new Error(`apple_music_http_${response.status}`);
  }
  return response.text();
}

async function scrapeDeveloperToken(fetchImpl: typeof fetch): Promise<string> {
  const html = await fetchText(`${MUSIC_ORIGIN}/us/browse`, fetchImpl, "text/html");
  const scriptPath = extractAppleMusicScriptPath(html);
  if (!scriptPath) throw new Error("apple_music_script_missing");
  const js = await fetchText(`${MUSIC_ORIGIN}${scriptPath}`, fetchImpl, "*/*");
  const token = extractAppleMusicToken(js);
  if (!token) throw new Error("apple_music_token_missing");
  return token;
}

function rememberToken(value: string): string {
  const payload = decodeJwtPayload(value);
  const exp = typeof payload?.exp === "number" ? payload.exp : null;
  const now = Math.floor(Date.now() / 1000);
  const refreshAt = exp == null ? Date.now() + 6 * 3600 * 1000 : (exp - TOKEN_REFRESH_MARGIN_S) * 1000;
  cachedToken = { value, refreshAt: Math.max(Date.now() + 60_000, refreshAt || now) };
  return value;
}

async function developerToken(fetchImpl: typeof fetch, rejected?: string): Promise<string> {
  if (cachedToken && cachedToken.value !== rejected && Date.now() < cachedToken.refreshAt) {
    return cachedToken.value;
  }
  return rememberToken(await scrapeDeveloperToken(fetchImpl));
}

export function appleMusicSearchUrl(query: string): URL {
  const url = new URL(`${AMP_ORIGIN}/v1/catalog/us/search`);
  url.searchParams.set("term", query);
  url.searchParams.set("types", "songs");
  url.searchParams.set("limit", String(ITUNES_SEARCH_LIMIT));
  return url;
}

async function searchWithToken(query: string, token: string, fetchImpl: typeof fetch): Promise<Response> {
  return fetchImpl(appleMusicSearchUrl(query), {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      Origin: MUSIC_ORIGIN,
      Referer: `${MUSIC_ORIGIN}/`,
      "User-Agent": CHROME_UA,
    },
  });
}

/** Catalog search used when iTunes Search rate-limits Cloudflare Worker egress. */
export async function lookupAppleMusicSongs(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MusicLookupHit[]> {
  let token = await developerToken(fetchImpl);
  let response = await searchWithToken(query, token, fetchImpl);
  if (response.status === 401 || response.status === 403) {
    token = await developerToken(fetchImpl, token);
    response = await searchWithToken(query, token, fetchImpl);
  }
  if (!response.ok) {
    throw new Error(`apple_music_http_${response.status}`);
  }
  return normalizeAppleMusicSongs(await response.json());
}

export function resetAppleMusicTokenForTests(): void {
  cachedToken = null;
}
