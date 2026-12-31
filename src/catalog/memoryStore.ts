import type { CatalogChart, ChartRequestRecord } from "./types";
import { chartFromRow, requestFromRow, type ChartRow, type RequestRow } from "./rows";
import { catalogRowMatchesNeedles, catalogSearchNeedles } from "./searchQuery";
import { likeContains } from "./validate";

/** In-memory stand-in for unit tests. Production uses D1. */
export class MemoryCatalogStore {
  charts: ChartRow[] = [];
  requests: RequestRow[] = [];

  searchCharts(query: string, limit: number): CatalogChart[] {
    const needles = catalogSearchNeedles(query);
    return this.charts
      .filter((row) => catalogRowMatchesNeedles(row.title, row.artist, needles))
      .slice(0, limit)
      .map(chartFromRow);
  }

  getChart(id: string): (CatalogChart & { r2Key: string }) | null {
    const row = this.charts.find((chart) => chart.id === id);
    if (!row?.r2_key) return null;
    return { ...chartFromRow(row), r2Key: row.r2_key };
  }

  findChartByExternalId(externalTrackId: string): CatalogChart | null {
    const row = this.charts.find((chart) => chart.external_track_id === externalTrackId);
    return row ? chartFromRow(row) : null;
  }

  insertChart(row: ChartRow): void {
    this.charts.push(row);
  }

  getRequestByExternalId(externalTrackId: string): ChartRequestRecord | null {
    const row = this.requests.find((request) => request.external_track_id === externalTrackId);
    return row ? requestFromRow(row) : null;
  }

  getRequestById(id: string): ChartRequestRecord | null {
    const row = this.requests.find((request) => request.id === id);
    return row ? requestFromRow(row) : null;
  }

  upsertRequest(input: {
    id: string;
    externalTrackId: string;
    title: string;
    artist: string;
    album: string | null;
    coverUrl: string | null;
    now: string;
  }): ChartRequestRecord {
    const existing = this.requests.find((request) => request.external_track_id === input.externalTrackId);
    if (existing) {
      existing.request_count += 1;
      existing.updated_at = input.now;
      existing.title = input.title;
      existing.artist = input.artist;
      existing.album = input.album;
      existing.cover_url = input.coverUrl;
      return requestFromRow(existing);
    }
    const row: RequestRow = {
      id: input.id,
      external_track_id: input.externalTrackId,
      title: input.title,
      artist: input.artist,
      album: input.album,
      cover_url: input.coverUrl,
      request_count: 1,
      status: "pending",
      fulfilled_chart_id: null,
      created_at: input.now,
      updated_at: input.now,
    };
    this.requests.push(row);
    return requestFromRow(row);
  }

  listRequests(): ChartRequestRecord[] {
    return [...this.requests]
      .sort((a, b) => {
        const pending = Number(a.status !== "pending") - Number(b.status !== "pending");
        if (pending !== 0) return pending;
        if (b.request_count !== a.request_count) return b.request_count - a.request_count;
        return b.created_at.localeCompare(a.created_at);
      })
      .map(requestFromRow);
  }

  fulfillRequest(requestId: string, chartId: string, now: string): void {
    const row = this.requests.find((request) => request.id === requestId);
    if (!row) return;
    row.status = "fulfilled";
    row.fulfilled_chart_id = chartId;
    row.updated_at = now;
  }

  likeContains = likeContains;
}
