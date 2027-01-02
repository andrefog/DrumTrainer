import { CATALOG_SEARCH_LIMIT } from "./limits";
import { chartFromRow, requestFromRow, type ChartRow, type RequestRow } from "./rows";
import { catalogSearchLikePatterns } from "./searchQuery";
import type { CatalogChart, ChartRequestRecord, D1DatabaseLike } from "./types";

export class D1CatalogStore {
  constructor(private readonly db: D1DatabaseLike) {}

  async searchCharts(query: string, limit = CATALOG_SEARCH_LIMIT): Promise<CatalogChart[]> {
    const likes = catalogSearchLikePatterns(query);
    if (likes.length === 0) return [];
    const wordClauses = likes.map(() => "(lower(title) LIKE ? ESCAPE '\\' OR lower(artist) LIKE ? ESCAPE '\\')");
    const result = await this.db
      .prepare(
        `SELECT id, title, artist, album, cover_url, bpm, difficulties_json, file_format, external_track_id, created_at
         FROM custom_charts
         WHERE ${wordClauses.join(" AND ")}
         ORDER BY created_at DESC
         LIMIT ?`,
      )
      .bind(...likes.flatMap((like) => [like, like]), limit)
      .all<ChartRow>();
    return result.results.map(chartFromRow);
  }

  async getChart(id: string): Promise<(CatalogChart & { r2Key: string }) | null> {
    const row = await this.db
      .prepare(
        `SELECT id, title, artist, album, cover_url, bpm, difficulties_json, r2_key, file_format, external_track_id, created_at
         FROM custom_charts WHERE id = ?`,
      )
      .bind(id)
      .first<ChartRow>();
    if (!row?.r2_key) return null;
    return { ...chartFromRow(row), r2Key: row.r2_key };
  }

  async findChartByExternalId(externalTrackId: string): Promise<CatalogChart | null> {
    const row = await this.db
      .prepare(
        `SELECT id, title, artist, album, cover_url, bpm, difficulties_json, file_format, external_track_id, created_at
         FROM custom_charts WHERE external_track_id = ? ORDER BY created_at DESC LIMIT 1`,
      )
      .bind(externalTrackId)
      .first<ChartRow>();
    return row ? chartFromRow(row) : null;
  }

  async insertChart(row: ChartRow & { r2_key: string }): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO custom_charts
          (id, title, artist, album, cover_url, bpm, difficulties_json, r2_key, file_format, external_track_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        row.id,
        row.title,
        row.artist,
        row.album,
        row.cover_url,
        row.bpm,
        row.difficulties_json,
        row.r2_key,
        row.file_format,
        row.external_track_id,
        row.created_at,
      )
      .run();
  }

  async getRequestByExternalId(externalTrackId: string): Promise<ChartRequestRecord | null> {
    const row = await this.db
      .prepare(`SELECT * FROM chart_requests WHERE external_track_id = ?`)
      .bind(externalTrackId)
      .first<RequestRow>();
    return row ? requestFromRow(row) : null;
  }

  async getRequestById(id: string): Promise<ChartRequestRecord | null> {
    const row = await this.db.prepare(`SELECT * FROM chart_requests WHERE id = ?`).bind(id).first<RequestRow>();
    return row ? requestFromRow(row) : null;
  }

  async upsertRequest(input: {
    id: string;
    externalTrackId: string;
    title: string;
    artist: string;
    album: string | null;
    coverUrl: string | null;
    now: string;
  }): Promise<{ record: ChartRequestRecord; created: boolean }> {
    const existing = await this.getRequestByExternalId(input.externalTrackId);
    if (existing) {
      await this.db
        .prepare(
          `UPDATE chart_requests
           SET request_count = request_count + 1,
               title = ?, artist = ?, album = ?, cover_url = ?, updated_at = ?
           WHERE external_track_id = ?`,
        )
        .bind(input.title, input.artist, input.album, input.coverUrl, input.now, input.externalTrackId)
        .run();
      const updated = await this.getRequestByExternalId(input.externalTrackId);
      return { record: updated ?? existing, created: false };
    }
    await this.db
      .prepare(
        `INSERT INTO chart_requests
          (id, external_track_id, title, artist, album, cover_url, request_count, status, fulfilled_chart_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, 'pending', NULL, ?, ?)`,
      )
      .bind(
        input.id,
        input.externalTrackId,
        input.title,
        input.artist,
        input.album,
        input.coverUrl,
        input.now,
        input.now,
      )
      .run();
    const created = await this.getRequestByExternalId(input.externalTrackId);
    if (!created) throw new Error("request_insert_failed");
    return { record: created, created: true };
  }

  async listRequests(): Promise<ChartRequestRecord[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM chart_requests
         ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,
                  request_count DESC,
                  created_at DESC`,
      )
      .all<RequestRow>();
    return result.results.map(requestFromRow);
  }

  async fulfillRequest(requestId: string, chartId: string, now: string): Promise<void> {
    await this.db
      .prepare(
        `UPDATE chart_requests
         SET status = 'fulfilled', fulfilled_chart_id = ?, updated_at = ?
         WHERE id = ?`,
      )
      .bind(chartId, now, requestId)
      .run();
  }
}
