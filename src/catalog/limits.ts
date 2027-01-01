/** Shared catalog limits. Keep request bodies well under Cloudflare's 100 MB Free/Pro cap. */

export const MAX_QUERY_LENGTH = 80;
export const MAX_TITLE_LENGTH = 200;
export const MAX_ARTIST_LENGTH = 200;
export const MAX_ALBUM_LENGTH = 200;
export const MAX_COVER_URL_LENGTH = 500;
export const MAX_EXTERNAL_TRACK_ID_LENGTH = 80;
export const MAX_STATUS_IDS = 20;
export const MAX_DIFFICULTIES_JSON_LENGTH = 2000;
export const MAX_BPM = 400;

/** Single-request multipart cap. formData() buffers the body; stay under Worker memory. */
export const MAX_MULTIPART_UPLOAD_BYTES = 32 * 1024 * 1024;

/** Chunked uploads exist because stem zips can exceed the 100 MB Pages request-body limit. */
export const MAX_CHUNKED_UPLOAD_BYTES = 200 * 1024 * 1024;
export const CHUNK_PART_BYTES = 8 * 1024 * 1024;
export const MAX_CHUNK_PARTS = 32;

export const REQUEST_RATE_LIMIT = 8;
export const REQUEST_RATE_WINDOW_MS = 10 * 60 * 1000;

export const ITUNES_SEARCH_LIMIT = 10;
export const ITUNES_LOOKUP_MERGE_LIMIT = 20;
export const ITUNES_ARTIST_LOOKUP_LIMIT = 3;
export const CATALOG_SEARCH_LIMIT = 20;
