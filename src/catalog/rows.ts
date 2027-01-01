import type { CatalogChart, ChartFileFormat, ChartRequestRecord, ChartRequestStatus } from "./types";

type ChartRow = {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  cover_url: string | null;
  bpm: number | null;
  difficulties_json: string | null;
  file_format: string;
  external_track_id: string | null;
  created_at: string;
  r2_key?: string;
};

type RequestRow = {
  id: string;
  external_track_id: string;
  title: string;
  artist: string;
  album: string | null;
  cover_url: string | null;
  request_count: number;
  status: string;
  fulfilled_chart_id: string | null;
  created_at: string;
  updated_at: string;
};

function parseDifficulties(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : null;
  } catch {
    return null;
  }
}

function asFormat(value: string): ChartFileFormat {
  return value === "sng" ? "sng" : "zip";
}

function asStatus(value: string): ChartRequestStatus {
  if (value === "fulfilled" || value === "rejected") return value;
  return "pending";
}

export function chartFromRow(row: ChartRow): CatalogChart {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    coverUrl: row.cover_url,
    bpm: row.bpm,
    difficulties: parseDifficulties(row.difficulties_json),
    fileFormat: asFormat(row.file_format),
    externalTrackId: row.external_track_id,
    createdAt: row.created_at,
  };
}

export function requestFromRow(row: RequestRow): ChartRequestRecord {
  return {
    id: row.id,
    externalTrackId: row.external_track_id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    coverUrl: row.cover_url,
    requestCount: Number(row.request_count) || 0,
    status: asStatus(row.status),
    fulfilledChartId: row.fulfilled_chart_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type { ChartRow, RequestRow };
