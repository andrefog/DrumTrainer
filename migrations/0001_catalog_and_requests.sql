-- DrumMaster custom catalog and song requests.
-- Compatible with production code that does not read these tables yet.

CREATE TABLE IF NOT EXISTS custom_charts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album TEXT,
  cover_url TEXT,
  bpm REAL,
  difficulties_json TEXT,
  r2_key TEXT NOT NULL,
  file_format TEXT NOT NULL CHECK (file_format IN ('zip', 'sng')),
  external_track_id TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_custom_charts_title ON custom_charts (title);
CREATE INDEX IF NOT EXISTS idx_custom_charts_artist ON custom_charts (artist);
CREATE INDEX IF NOT EXISTS idx_custom_charts_external_track_id ON custom_charts (external_track_id);

CREATE TABLE IF NOT EXISTS chart_requests (
  id TEXT PRIMARY KEY,
  external_track_id TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  album TEXT,
  cover_url TEXT,
  request_count INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('pending', 'fulfilled', 'rejected')),
  fulfilled_chart_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (fulfilled_chart_id) REFERENCES custom_charts(id)
);

CREATE INDEX IF NOT EXISTS idx_chart_requests_status_count
  ON chart_requests (status, request_count DESC, created_at DESC);
