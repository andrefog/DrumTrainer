import type { LocalChartRequest, RequestStatusHit } from "./types";

export const REQUEST_STORAGE_KEY = "drumtrainer.chartRequests.v1";

export type RequestStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function defaultStorage(): RequestStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readLocalRequests(storage: RequestStorage | null = defaultStorage()): LocalChartRequest[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(REQUEST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLocalRequest);
  } catch {
    return [];
  }
}

function isLocalRequest(value: unknown): value is LocalChartRequest {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.externalTrackId === "string"
    && typeof row.title === "string"
    && typeof row.artist === "string"
    && typeof row.requestedAt === "string"
    && typeof row.notified === "boolean"
    && (row.coverUrl == null || typeof row.coverUrl === "string");
}

export function writeLocalRequests(
  requests: readonly LocalChartRequest[],
  storage: RequestStorage | null = defaultStorage(),
): void {
  storage?.setItem(REQUEST_STORAGE_KEY, JSON.stringify(requests));
}

export function rememberLocalRequest(
  entry: Omit<LocalChartRequest, "notified" | "requestedAt"> & { requestedAt?: string },
  storage: RequestStorage | null = defaultStorage(),
): LocalChartRequest[] {
  const current = readLocalRequests(storage);
  const next: LocalChartRequest = {
    externalTrackId: entry.externalTrackId,
    title: entry.title,
    artist: entry.artist,
    coverUrl: entry.coverUrl,
    requestedAt: entry.requestedAt ?? new Date().toISOString(),
    notified: false,
  };
  const without = current.filter((row) => row.externalTrackId !== next.externalTrackId);
  const requests = [next, ...without];
  writeLocalRequests(requests, storage);
  return requests;
}

export function markRequestNotified(
  externalTrackId: string,
  storage: RequestStorage | null = defaultStorage(),
): LocalChartRequest[] {
  const requests = readLocalRequests(storage).map((row) =>
    row.externalTrackId === externalTrackId ? { ...row, notified: true } : row,
  );
  writeLocalRequests(requests, storage);
  return requests;
}

export function pendingNotificationIds(requests: readonly LocalChartRequest[]): string[] {
  return requests.filter((row) => !row.notified).map((row) => row.externalTrackId);
}

/** Fulfilled requests that have not yet been shown. Already-notified rows stay silent. */
export function detectFulfilledNotifications(
  local: readonly LocalChartRequest[],
  statuses: readonly RequestStatusHit[],
): Array<LocalChartRequest & { chartId: string }> {
  const byId = new Map(statuses.map((hit) => [hit.externalTrackId, hit]));
  const notices: Array<LocalChartRequest & { chartId: string }> = [];
  for (const row of local) {
    if (row.notified) continue;
    const status = byId.get(row.externalTrackId);
    const chartId = status?.chart?.id ?? status?.request?.fulfilledChartId ?? null;
    if (status?.status === "fulfilled" && chartId) {
      notices.push({ ...row, chartId });
    }
  }
  return notices;
}

export function localRequestState(
  externalTrackId: string,
  local: readonly LocalChartRequest[],
): "requested" | null {
  return local.some((row) => row.externalTrackId === externalTrackId) ? "requested" : null;
}
