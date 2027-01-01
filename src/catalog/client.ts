import type { CatalogChart, ChartRequestRecord, MusicLookupHit, RequestStatusHit } from "./types";
import { CHUNK_PART_BYTES, MAX_MULTIPART_UPLOAD_BYTES } from "./limits";
import { lookupItunesSongs } from "./itunes";
import { sanitizeQuery } from "./validate";

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || `http_${response.status}`);
  }
  return payload;
}

export async function searchCatalog(query: string, fetchImpl: typeof fetch = fetch): Promise<CatalogChart[]> {
  const response = await fetchImpl(`/api/catalog/search?q=${encodeURIComponent(query)}`);
  if (response.status === 503) return [];
  const payload = await readJson<{ hits: CatalogChart[] }>(response);
  return payload.hits ?? [];
}

export async function lookupMusic(query: string, fetchImpl: typeof fetch = fetch): Promise<MusicLookupHit[]> {
  try {
    const response = await fetchImpl(`/api/music-lookup?q=${encodeURIComponent(query)}`);
    if (response.ok) {
      const payload = await readJson<{ hits: MusicLookupHit[] }>(response);
      return payload.hits ?? [];
    }
  } catch {
    /* Pages Function lookup is unreliable when iTunes rejects Worker egress. */
  }
  const sanitized = sanitizeQuery(query);
  if (!sanitized) throw new Error("invalid_query");
  return lookupItunesSongs(sanitized, fetchImpl);
}

export async function submitChartRequest(
  hit: MusicLookupHit,
  fetchImpl: typeof fetch = fetch,
): Promise<ChartRequestRecord> {
  const response = await fetchImpl("/api/requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(hit),
  });
  const payload = await readJson<{ request: ChartRequestRecord }>(response);
  return payload.request;
}

export async function fetchRequestStatus(
  ids: readonly string[],
  fetchImpl: typeof fetch = fetch,
): Promise<RequestStatusHit[]> {
  if (ids.length === 0) return [];
  const response = await fetchImpl(`/api/requests/status?ids=${encodeURIComponent(ids.join(","))}`);
  if (!response.ok) return [];
  const payload = (await response.json()) as { hits?: RequestStatusHit[] };
  return payload.hits ?? [];
}

export async function downloadCatalogChart(
  chart: CatalogChart,
  fetchImpl: typeof fetch = fetch,
): Promise<{ name: string; data: Uint8Array }> {
  const response = await fetchImpl(`/api/catalog/${encodeURIComponent(chart.id)}/file`);
  if (!response.ok) {
    let code = "download_failed";
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) code = payload.error;
    } catch {
      /* binary or empty error body */
    }
    throw new Error(code);
  }
  const data = new Uint8Array(await response.arrayBuffer());
  return { name: `${chart.title || "chart"}.${chart.fileFormat}`, data };
}

export function isStorageUnavailable(err: unknown): boolean {
  return err instanceof Error && err.message === "storage_unavailable";
}

export async function listAdminRequests(token: string, fetchImpl: typeof fetch = fetch): Promise<ChartRequestRecord[]> {
  const response = await fetchImpl("/api/admin/requests", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = await readJson<{ requests: ChartRequestRecord[] }>(response);
  return payload.requests ?? [];
}

export type AdminUploadInput = {
  file: File;
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
  bpm?: string;
  requestId?: string;
  externalTrackId?: string;
};

function appendMeta(form: FormData, input: AdminUploadInput): void {
  form.set("title", input.title);
  form.set("artist", input.artist);
  if (input.album) form.set("album", input.album);
  if (input.coverUrl) form.set("coverUrl", input.coverUrl);
  if (input.bpm) form.set("bpm", input.bpm);
  if (input.requestId) form.set("requestId", input.requestId);
  if (input.externalTrackId) form.set("externalTrackId", input.externalTrackId);
}

export async function uploadAdminChart(
  token: string,
  input: AdminUploadInput,
  fetchImpl: typeof fetch = fetch,
): Promise<CatalogChart> {
  if (input.file.size <= MAX_MULTIPART_UPLOAD_BYTES) {
    const form = new FormData();
    form.set("file", input.file);
    appendMeta(form, input);
    const response = await fetchImpl("/api/admin/charts", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const payload = await readJson<{ chart: CatalogChart }>(response);
    return payload.chart;
  }

  const start = await fetchImpl("/api/admin/uploads", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ fileName: input.file.name, size: input.file.size }),
  });
  const session = await readJson<{ uploadId: string; partSize: number }>(start);
  const partSize = session.partSize || CHUNK_PART_BYTES;
  let part = 1;
  for (let offset = 0; offset < input.file.size; offset += partSize) {
    const blob = input.file.slice(offset, offset + partSize);
    const response = await fetchImpl(`/api/admin/uploads/${session.uploadId}?part=${part}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: blob,
    });
    await readJson(response);
    part += 1;
  }
  const complete = await fetchImpl(`/api/admin/uploads/${session.uploadId}/complete`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      title: input.title,
      artist: input.artist,
      album: input.album,
      coverUrl: input.coverUrl,
      bpm: input.bpm,
      requestId: input.requestId,
      externalTrackId: input.externalTrackId,
    }),
  });
  const payload = await readJson<{ chart: CatalogChart }>(complete);
  return payload.chart;
}
