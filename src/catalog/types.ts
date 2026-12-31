export type ChartFileFormat = "zip" | "sng";
export type ChartRequestStatus = "pending" | "fulfilled" | "rejected";

export type CatalogChart = {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  coverUrl: string | null;
  bpm: number | null;
  difficulties: string[] | null;
  fileFormat: ChartFileFormat;
  externalTrackId: string | null;
  createdAt: string;
};

export type ChartRequestRecord = {
  id: string;
  externalTrackId: string;
  title: string;
  artist: string;
  album: string | null;
  coverUrl: string | null;
  requestCount: number;
  status: ChartRequestStatus;
  fulfilledChartId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MusicLookupHit = {
  externalTrackId: string;
  title: string;
  artist: string;
  album: string | null;
  coverUrl: string | null;
};

export type RequestStatusHit = {
  externalTrackId: string;
  status: ChartRequestStatus | "unknown";
  request: ChartRequestRecord | null;
  chart: CatalogChart | null;
};

export type CatalogEnv = {
  DRUM_DB?: D1DatabaseLike;
  CUSTOM_CHARTS_BUCKET?: R2BucketLike;
  DRUMMASTER_ADMIN_TOKEN?: string;
  RESEND_API_KEY?: string;
  DRUMMASTER_EMAIL?: string;
};

export type D1PreparedLike = {
  bind: (...values: unknown[]) => D1PreparedLike;
  first: <T = Record<string, unknown>>() => Promise<T | null>;
  all: <T = Record<string, unknown>>() => Promise<{ results: T[] }>;
  run: () => Promise<unknown>;
};

export type D1DatabaseLike = {
  prepare: (sql: string) => D1PreparedLike;
};

export type R2ObjectLike = {
  body: ReadableStream | null;
  arrayBuffer?: () => Promise<ArrayBuffer>;
  httpMetadata?: { contentType?: string };
  size?: number;
};

export type R2BucketLike = {
  put: (
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | Blob,
    options?: { httpMetadata?: { contentType?: string } },
  ) => Promise<unknown>;
  get: (key: string) => Promise<R2ObjectLike | null>;
  delete?: (key: string) => Promise<unknown>;
};

export type LocalChartRequest = {
  externalTrackId: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  requestedAt: string;
  notified: boolean;
};
