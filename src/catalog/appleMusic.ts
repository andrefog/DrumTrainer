import { ITUNES_SEARCH_LIMIT } from "./limits";
import type { MusicLookupHit } from "./types";
import { sanitizeCoverUrl } from "./validate";

const MUSIC_ORIGIN = "https://music.apple.com";
const AMP_ORIGIN = "https://amp-api.music.apple.com";
const TOKEN_REFRESH_MARGIN_S = 3600;
const SCRIPT_RE = /\/assets\/index[~-][^"' ]+\.js/;
const JWT_RE = /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g;
const SEARCH_JSON_RE = /<script[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i;
const SONG_SUBTITLE_RE = /^Song\s*[·•]\s*(.+)$/i;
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

type HtmlLink = { title?: unknown };

type HtmlSongItem = {
  title?: unknown;
  subtitle?: unknown;
  itemKind?: unknown;
  subtitleLinks?: unknown;
  tertiaryLinks?: unknown;
  artwork?: { dictionary?: { url?: unknown }; url?: unknown };
  contentDescriptor?: {
    kind?: unknown;
    identifiers?: { storeAdamID?: unknown };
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

export function appleMusicHtmlSearchUrl(query: string): URL {
  const url = new URL(`${MUSIC_ORIGIN}/us/search`);
  url.searchParams.set("term", query);
  return url;
}

function firstLinkTitle(links: unknown): string {
  if (!Array.isArray(links) || links.length === 0) return "";
  const first = links[0] as HtmlLink;
  return asText(first?.title);
}

function artistFromHtmlSong(item: HtmlSongItem): string {
  const linked = firstLinkTitle(item.subtitleLinks);
  if (linked) return linked;
  const subtitle = asText(item.subtitle).replace(/\u202f/g, " ");
  return SONG_SUBTITLE_RE.exec(subtitle)?.[1]?.trim() ?? "";
}

function htmlArtworkUrl(item: HtmlSongItem): string | null {
  return artworkUrl(item.artwork?.dictionary?.url) ?? artworkUrl(item.artwork?.url);
}

function htmlSongSections(payload: unknown): unknown[] {
  if (!payload || typeof payload !== "object") return [];
  const pages = (payload as { data?: unknown }).data;
  if (!Array.isArray(pages) || pages.length === 0) return [];
  const page = pages[0] as { data?: { sections?: unknown } };
  return Array.isArray(page?.data?.sections) ? page.data.sections : [];
}

export function extractAppleMusicSearchPayload(html: string): unknown {
  const match = SEARCH_JSON_RE.exec(html);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]) as unknown;
  } catch {
    return null;
  }
}

export function normalizeAppleMusicHtmlSongs(payload: unknown): MusicLookupHit[] {
  const hits: MusicLookupHit[] = [];
  const seen = new Set<string>();
  for (const section of htmlSongSections(payload)) {
    if (!section || typeof section !== "object") continue;
    const items = (section as { items?: unknown }).items;
    if (!Array.isArray(items)) continue;
    for (const raw of items) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as HtmlSongItem;
      const kind = asText(item.contentDescriptor?.kind) || asText(item.itemKind);
      if (kind !== "song" && kind !== "songs") continue;
      const trackId = asText(item.contentDescriptor?.identifiers?.storeAdamID);
      const title = asText(item.title);
      const artist = artistFromHtmlSong(item);
      if (!/^[0-9]{1,20}$/.test(trackId) || !title || !artist || seen.has(trackId)) continue;
      seen.add(trackId);
      hits.push({
        externalTrackId: `itunes:${trackId}`,
        title,
        artist,
        album: firstLinkTitle(item.tertiaryLinks) || null,
        coverUrl: htmlArtworkUrl(item),
      });
      if (hits.length >= ITUNES_SEARCH_LIMIT) return hits;
    }
  }
  return hits;
}

async function lookupAppleMusicHtmlSongs(query: string, fetchImpl: typeof fetch): Promise<MusicLookupHit[]> {
  const html = await fetchText(appleMusicHtmlSearchUrl(query).toString(), fetchImpl, "text/html");
  const hits = normalizeAppleMusicHtmlSongs(extractAppleMusicSearchPayload(html));
  if (hits.length === 0) throw new Error("apple_music_html_empty");
  return hits;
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

async function lookupAppleMusicAmpSongs(query: string, fetchImpl: typeof fetch): Promise<MusicLookupHit[]> {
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

/** Catalog search used when iTunes Search rate-limits Cloudflare Worker egress. */
export async function lookupAppleMusicSongs(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MusicLookupHit[]> {
  try {
    return await lookupAppleMusicHtmlSongs(query, fetchImpl);
  } catch (htmlErr) {
    try {
      return await lookupAppleMusicAmpSongs(query, fetchImpl);
    } catch {
      throw htmlErr instanceof Error ? htmlErr : new Error("apple_music_unavailable");
    }
  }
}

export function resetAppleMusicTokenForTests(): void {
  cachedToken = null;
}
