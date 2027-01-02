import { D1CatalogStore } from "./d1Store";
import { notifyDrumMasterOfRequest } from "./email";
import { errorResponse, jsonResponse, clientIp } from "./http";
import { lookupItunesSongs } from "./itunes";
import {
  CHUNK_PART_BYTES,
  MAX_CHUNK_PARTS,
  MAX_CHUNKED_UPLOAD_BYTES,
  MAX_MULTIPART_UPLOAD_BYTES,
} from "./limits";
import { consumeRateLimit } from "./rateLimit";
import { authorizeAdmin } from "./token";
import type { CatalogEnv, ChartFileFormat, R2BucketLike, RequestStatusHit } from "./types";
import {
  detectChartFormat,
  fileFormatFromName,
  newId,
  nowIso,
  parseStatusIds,
  sanitizeAlbum,
  sanitizeArtist,
  sanitizeBpm,
  sanitizeChartId,
  sanitizeCoverUrl,
  sanitizeDifficultiesJson,
  sanitizeExternalTrackId,
  sanitizeQuery,
  sanitizeTitle,
} from "./validate";

type UploadSession = {
  key: string;
  fileName: string;
  format: ChartFileFormat;
  parts: Map<number, Uint8Array>;
  bytes: number;
  createdAt: number;
};

const uploadSessions = new Map<string, UploadSession>();

function storeOf(env: CatalogEnv): D1CatalogStore | null {
  return env.DRUM_DB ? new D1CatalogStore(env.DRUM_DB) : null;
}

function missingDb(): Response {
  return errorResponse("catalog_unavailable", 503);
}

function missingBucket(): Response {
  return errorResponse("storage_unavailable", 503);
}

async function requireAdmin(request: Request, env: CatalogEnv): Promise<Response | null> {
  const ok = await authorizeAdmin(request, env.DRUMMASTER_ADMIN_TOKEN);
  return ok ? null : errorResponse("unauthorized", 401);
}

function contentTypeFor(format: ChartFileFormat): string {
  return format === "sng" ? "application/octet-stream" : "application/zip";
}

function downloadName(title: string, format: ChartFileFormat): string {
  const safe = title.replace(/[^\w.\- ]+/g, "").trim() || "chart";
  return `${safe}.${format}`;
}

export async function handleCatalogSearch(request: Request, env: CatalogEnv): Promise<Response> {
  const store = storeOf(env);
  if (!store) return missingDb();
  const query = sanitizeQuery(new URL(request.url).searchParams.get("q"));
  if (!query) return errorResponse("invalid_query", 400);
  const hits = await store.searchCharts(query);
  return jsonResponse({ hits });
}

export async function handleCatalogFile(_request: Request, env: CatalogEnv, idRaw: string): Promise<Response> {
  const store = storeOf(env);
  if (!store) return missingDb();
  if (!env.CUSTOM_CHARTS_BUCKET) return missingBucket();
  const id = sanitizeChartId(idRaw);
  if (!id) return errorResponse("invalid_id", 400);
  const chart = await store.getChart(id);
  if (!chart) return errorResponse("not_found", 404);
  const object = await env.CUSTOM_CHARTS_BUCKET.get(chart.r2Key);
  if (!object?.body) return errorResponse("not_found", 404);
  return new Response(object.body, {
    headers: {
      "content-type": object.httpMetadata?.contentType || contentTypeFor(chart.fileFormat),
      "content-disposition": `attachment; filename="${downloadName(chart.title, chart.fileFormat)}"`,
      "cache-control": "private, max-age=60",
      "cross-origin-resource-policy": "same-origin",
    },
  });
}

export async function handleMusicLookup(request: Request, fetchImpl: typeof fetch = fetch): Promise<Response> {
  const query = sanitizeQuery(new URL(request.url).searchParams.get("q"));
  if (!query) return errorResponse("invalid_query", 400);
  try {
    const hits = await lookupItunesSongs(query, fetchImpl);
    return jsonResponse({ hits });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "itunes_unavailable";
    console.error("music_lookup_failed", reason);
    return errorResponse("lookup_unavailable", 502);
  }
}

export async function handleCreateRequest(
  request: Request,
  env: CatalogEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const store = storeOf(env);
  if (!store) return missingDb();
  if (!consumeRateLimit(`req:${clientIp(request)}`)) return errorResponse("rate_limited", 429);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("invalid_json", 400);
  }
  if (!body || typeof body !== "object") return errorResponse("invalid_json", 400);
  const payload = body as Record<string, unknown>;
  const externalTrackId = sanitizeExternalTrackId(payload.externalTrackId);
  const title = sanitizeTitle(payload.title);
  const artist = sanitizeArtist(payload.artist);
  const album = sanitizeAlbum(payload.album);
  const coverUrl = sanitizeCoverUrl(payload.coverUrl);
  if (!externalTrackId || !title || !artist || coverUrl === undefined) {
    return errorResponse("invalid_request", 400);
  }
  const { record, created } = await store.upsertRequest({
    id: newId(),
    externalTrackId,
    title,
    artist,
    album,
    coverUrl,
    now: nowIso(),
  });
  if (created) {
    await notifyDrumMasterOfRequest(record, env, fetchImpl);
  }
  return jsonResponse({ request: record }, created ? 201 : 200);
}

export async function handleRequestStatus(request: Request, env: CatalogEnv): Promise<Response> {
  const store = storeOf(env);
  if (!store) return missingDb();
  const ids = parseStatusIds(new URL(request.url).searchParams.get("ids"));
  if (!ids) return errorResponse("invalid_ids", 400);
  const hits: RequestStatusHit[] = [];
  for (const externalTrackId of ids) {
    const chart = await store.findChartByExternalId(externalTrackId);
    const row = await store.getRequestByExternalId(externalTrackId);
    if (chart) {
      hits.push({
        externalTrackId,
        status: "fulfilled",
        request: row,
        chart,
      });
      continue;
    }
    hits.push({
      externalTrackId,
      status: row?.status ?? "unknown",
      request: row,
      chart: null,
    });
  }
  return jsonResponse({ hits });
}

export async function handleAdminListRequests(request: Request, env: CatalogEnv): Promise<Response> {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const store = storeOf(env);
  if (!store) return missingDb();
  return jsonResponse({ requests: await store.listRequests() });
}

type ChartMeta = {
  title: string;
  artist: string;
  album: string | null;
  coverUrl: string | null;
  bpm: number | null;
  difficultiesJson: string | null;
  requestId: string | null;
  externalTrackId: string | null;
};

function readMeta(source: Record<string, unknown>): ChartMeta | null {
  const title = sanitizeTitle(source.title);
  const artist = sanitizeArtist(source.artist);
  const album = sanitizeAlbum(source.album);
  const coverUrl = sanitizeCoverUrl(source.coverUrl ?? source.cover_url);
  const bpm = sanitizeBpm(source.bpm);
  const difficultiesJson = sanitizeDifficultiesJson(source.difficultiesJson ?? source.difficulties_json);
  const requestId = source.requestId || source.request_id ? sanitizeChartId(source.requestId ?? source.request_id) : null;
  const externalTrackId = source.externalTrackId || source.external_track_id
    ? sanitizeExternalTrackId(source.externalTrackId ?? source.external_track_id)
    : null;
  if (!title || !artist || coverUrl === undefined || bpm === undefined || difficultiesJson === undefined) return null;
  if ((source.requestId || source.request_id) && !requestId) return null;
  if ((source.externalTrackId || source.external_track_id) && !externalTrackId) return null;
  return { title, artist, album, coverUrl, bpm, difficultiesJson, requestId, externalTrackId };
}

async function persistChart(
  store: D1CatalogStore,
  bucket: R2BucketLike,
  bytes: Uint8Array,
  fileName: string,
  meta: ChartMeta,
): Promise<Response> {
  const format = detectChartFormat(bytes, fileName);
  if (!format) return errorResponse("invalid_file", 400);
  const id = newId();
  const r2Key = `charts/${id}.${format}`;
  await bucket.put(r2Key, bytes, { httpMetadata: { contentType: contentTypeFor(format) } });
  const createdAt = nowIso();
  await store.insertChart({
    id,
    title: meta.title,
    artist: meta.artist,
    album: meta.album,
    cover_url: meta.coverUrl,
    bpm: meta.bpm,
    difficulties_json: meta.difficultiesJson,
    r2_key: r2Key,
    file_format: format,
    external_track_id: meta.externalTrackId,
    created_at: createdAt,
  });
  let request = meta.requestId ? await store.getRequestById(meta.requestId) : null;
  if (!request && meta.externalTrackId) request = await store.getRequestByExternalId(meta.externalTrackId);
  if (request) await store.fulfillRequest(request.id, id, createdAt);
  const stored = await store.getChart(id);
  const chart = stored
    ? {
        id: stored.id,
        title: stored.title,
        artist: stored.artist,
        album: stored.album,
        coverUrl: stored.coverUrl,
        bpm: stored.bpm,
        difficulties: stored.difficulties,
        fileFormat: stored.fileFormat,
        externalTrackId: stored.externalTrackId,
        createdAt: stored.createdAt,
      }
    : null;
  return jsonResponse({ chart, fulfilledRequestId: request?.id ?? null }, 201);
}

export async function handleAdminUploadChart(request: Request, env: CatalogEnv): Promise<Response> {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const store = storeOf(env);
  if (!store) return missingDb();
  if (!env.CUSTOM_CHARTS_BUCKET) return missingBucket();
  const length = Number(request.headers.get("content-length") || "0");
  if (length > MAX_MULTIPART_UPLOAD_BYTES + 64_000) return errorResponse("file_too_large", 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse("invalid_multipart", 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return errorResponse("missing_file", 400);
  if (file.size <= 0 || file.size > MAX_MULTIPART_UPLOAD_BYTES) return errorResponse("file_too_large", 413);
  if (!fileFormatFromName(file.name)) return errorResponse("invalid_file", 400);
  const meta = readMeta({
    title: form.get("title"),
    artist: form.get("artist"),
    album: form.get("album"),
    coverUrl: form.get("coverUrl"),
    bpm: form.get("bpm"),
    difficultiesJson: form.get("difficultiesJson"),
    requestId: form.get("requestId"),
    externalTrackId: form.get("externalTrackId"),
  });
  if (!meta) return errorResponse("invalid_metadata", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return persistChart(store, env.CUSTOM_CHARTS_BUCKET, bytes, file.name, meta);
}

export async function handleAdminStartUpload(request: Request, env: CatalogEnv): Promise<Response> {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  if (!env.CUSTOM_CHARTS_BUCKET) return missingBucket();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("invalid_json", 400);
  }
  if (!body || typeof body !== "object") return errorResponse("invalid_json", 400);
  const payload = body as Record<string, unknown>;
  const fileName = typeof payload.fileName === "string" ? payload.fileName : "";
  const format = fileFormatFromName(fileName);
  const size = typeof payload.size === "number" ? payload.size : Number(payload.size);
  if (!format || !Number.isFinite(size) || size <= 0 || size > MAX_CHUNKED_UPLOAD_BYTES) {
    return errorResponse("invalid_file", 400);
  }
  const id = newId();
  uploadSessions.set(id, {
    key: `charts/${id}.${format}`,
    fileName,
    format,
    parts: new Map(),
    bytes: 0,
    createdAt: Date.now(),
  });
  return jsonResponse({ uploadId: id, partSize: CHUNK_PART_BYTES }, 201);
}

export async function handleAdminUploadPart(
  request: Request,
  env: CatalogEnv,
  uploadIdRaw: string,
): Promise<Response> {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const uploadId = sanitizeChartId(uploadIdRaw);
  const session = uploadId ? uploadSessions.get(uploadId) : undefined;
  if (!session) return errorResponse("not_found", 404);
  const partNumber = Number(new URL(request.url).searchParams.get("part"));
  if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > MAX_CHUNK_PARTS) {
    return errorResponse("invalid_part", 400);
  }
  const buffer = new Uint8Array(await request.arrayBuffer());
  if (buffer.byteLength <= 0 || buffer.byteLength > CHUNK_PART_BYTES) return errorResponse("invalid_part", 400);
  session.parts.set(partNumber, buffer);
  session.bytes = [...session.parts.values()].reduce((sum, part) => sum + part.byteLength, 0);
  if (session.bytes > MAX_CHUNKED_UPLOAD_BYTES) {
    uploadSessions.delete(uploadId!);
    return errorResponse("file_too_large", 413);
  }
  return jsonResponse({ uploadId, part: partNumber, received: buffer.byteLength });
}

export async function handleAdminCompleteUpload(
  request: Request,
  env: CatalogEnv,
  uploadIdRaw: string,
): Promise<Response> {
  const denied = await requireAdmin(request, env);
  if (denied) return denied;
  const store = storeOf(env);
  if (!store) return missingDb();
  if (!env.CUSTOM_CHARTS_BUCKET) return missingBucket();
  const uploadId = sanitizeChartId(uploadIdRaw);
  const session = uploadId ? uploadSessions.get(uploadId) : undefined;
  if (!session) return errorResponse("not_found", 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("invalid_json", 400);
  }
  if (!body || typeof body !== "object") return errorResponse("invalid_json", 400);
  const meta = readMeta(body as Record<string, unknown>);
  if (!meta) return errorResponse("invalid_metadata", 400);
  const ordered = [...session.parts.entries()].sort((a, b) => a[0] - b[0]);
  if (ordered.length === 0) return errorResponse("missing_file", 400);
  const bytes = new Uint8Array(session.bytes);
  let offset = 0;
  for (const [, part] of ordered) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  uploadSessions.delete(uploadId!);
  return persistChart(store, env.CUSTOM_CHARTS_BUCKET, bytes, session.fileName, meta);
}

export function resetUploadSessionsForTests(): void {
  uploadSessions.clear();
}
