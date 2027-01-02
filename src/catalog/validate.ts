import {
  MAX_ALBUM_LENGTH,
  MAX_ARTIST_LENGTH,
  MAX_BPM,
  MAX_COVER_URL_LENGTH,
  MAX_DIFFICULTIES_JSON_LENGTH,
  MAX_EXTERNAL_TRACK_ID_LENGTH,
  MAX_QUERY_LENGTH,
  MAX_STATUS_IDS,
  MAX_TITLE_LENGTH,
} from "./limits";
import type { ChartFileFormat } from "./types";

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const EXTERNAL_TRACK_ID = /^itunes:[0-9]{1,20}$/;
const CHART_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function sanitizeQuery(raw: string | null): string | null {
  if (raw == null) return null;
  const query = raw.trim().replace(/\s+/g, " ");
  if (!query || query.length > MAX_QUERY_LENGTH || CONTROL_CHARS.test(query)) return null;
  return query;
}

export function sanitizeText(raw: unknown, max: number, required: boolean): string | null {
  if (raw == null) return required ? null : "";
  if (typeof raw !== "string") return null;
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value) return required ? null : "";
  if (value.length > max || CONTROL_CHARS.test(value)) return null;
  return value;
}

export function sanitizeTitle(raw: unknown): string | null {
  return sanitizeText(raw, MAX_TITLE_LENGTH, true);
}

export function sanitizeArtist(raw: unknown): string | null {
  return sanitizeText(raw, MAX_ARTIST_LENGTH, true);
}

export function sanitizeAlbum(raw: unknown): string | null {
  const value = sanitizeText(raw, MAX_ALBUM_LENGTH, false);
  return value === "" ? null : value;
}

export function sanitizeExternalTrackId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > MAX_EXTERNAL_TRACK_ID_LENGTH) return null;
  return EXTERNAL_TRACK_ID.test(value) ? value : null;
}

export function sanitizeChartId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  return CHART_ID.test(value) ? value : null;
}

/** Cover art must be https. Empty becomes null. */
export function sanitizeCoverUrl(raw: unknown): string | null | undefined {
  if (raw == null || raw === "") return null;
  if (typeof raw !== "string") return undefined;
  const value = raw.trim();
  if (!value) return null;
  if (value.length > MAX_COVER_URL_LENGTH || CONTROL_CHARS.test(value)) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== "https:") return undefined;
  if (parsed.username || parsed.password) return undefined;
  return parsed.toString();
}

export function sanitizeBpm(raw: unknown): number | null | undefined {
  if (raw == null || raw === "") return null;
  const value = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : NaN;
  if (!Number.isFinite(value) || value <= 0 || value > MAX_BPM) return undefined;
  return Math.round(value * 100) / 100;
}

export function sanitizeDifficultiesJson(raw: unknown): string | null | undefined {
  if (raw == null || raw === "") return null;
  if (typeof raw !== "string") return undefined;
  const value = raw.trim();
  if (!value) return null;
  if (value.length > MAX_DIFFICULTIES_JSON_LENGTH) return undefined;
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) return undefined;
    return JSON.stringify(parsed);
  } catch {
    return undefined;
  }
}

export function parseStatusIds(raw: string | null): string[] | null {
  if (!raw) return null;
  const ids = raw
    .split(",")
    .map((part) => sanitizeExternalTrackId(part))
    .filter((part): part is string => Boolean(part));
  const unique = [...new Set(ids)];
  if (unique.length === 0 || unique.length > MAX_STATUS_IDS) return null;
  return unique;
}

export function fileFormatFromName(name: string): ChartFileFormat | null {
  const lower = name.trim().toLowerCase();
  if (lower.endsWith(".zip")) return "zip";
  if (lower.endsWith(".sng")) return "sng";
  return null;
}

export function detectChartFormat(bytes: Uint8Array, fileName: string): ChartFileFormat | null {
  const named = fileFormatFromName(fileName);
  if (!named || bytes.byteLength < 6) return null;
  if (named === "zip") {
    const zip = bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07);
    return zip ? "zip" : null;
  }
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
  return magic === "SNGPKG" ? "sng" : null;
}

export function likeContains(query: string): string {
  return `%${query.replace(/[\\%_]/g, "\\$&")}%`;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(now = new Date()): string {
  return now.toISOString();
}
