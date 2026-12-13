-- 0001_init.sql — initial Vydexio schema.
-- Mirrors docs/architecture/DATABASE_DESIGN.md. Forward-only: never edit this
-- file after it has shipped; add 0002_*.sql for changes.

CREATE TABLE downloads (
  id              TEXT PRIMARY KEY,
  source_url      TEXT NOT NULL,
  canonical_url   TEXT,
  source_site     TEXT,
  title           TEXT NOT NULL,
  media_kind      TEXT NOT NULL CHECK (media_kind IN ('video','audio')),
  format_id       TEXT,
  quality_label   TEXT,
  container       TEXT,
  output_name     TEXT NOT NULL,
  file_path       TEXT,
  file_size_bytes INTEGER,
  total_bytes     INTEGER,
  duration_sec    REAL,
  thumbnail_path  TEXT,
  status          TEXT NOT NULL CHECK (status IN
                    ('waiting','active','pausing','paused','canceling','canceled',
                     'converting','completed','failed','interrupted')),
  progress        REAL NOT NULL DEFAULT 0,
  speed_bps       INTEGER,
  eta_sec         INTEGER,
  error_code      TEXT,
  error_message   TEXT,
  attempt         INTEGER NOT NULL DEFAULT 1,
  is_resumable    INTEGER NOT NULL DEFAULT 0,
  created_at      INTEGER NOT NULL,
  started_at      INTEGER,
  updated_at      INTEGER NOT NULL,
  completed_at    INTEGER
);
CREATE INDEX idx_downloads_status ON downloads(status, created_at DESC);
CREATE INDEX idx_downloads_created ON downloads(created_at DESC);

CREATE TABLE history (
  id              TEXT PRIMARY KEY,
  download_id     TEXT REFERENCES downloads(id) ON DELETE SET NULL,
  source_url      TEXT NOT NULL,
  source_site     TEXT,
  title           TEXT NOT NULL,
  media_kind      TEXT NOT NULL CHECK (media_kind IN ('video','audio')),
  quality_label   TEXT,
  container       TEXT,
  file_path       TEXT,
  file_size_bytes INTEGER,
  duration_sec    REAL,
  outcome         TEXT NOT NULL CHECK (outcome IN ('completed','failed','canceled','restricted')),
  error_code      TEXT,
  occurred_at     INTEGER NOT NULL
);
CREATE INDEX idx_history_time ON history(occurred_at DESC);
CREATE INDEX idx_history_kind ON history(media_kind, occurred_at DESC);
CREATE INDEX idx_history_outcome ON history(outcome);

CREATE TABLE library_items (
  id              TEXT PRIMARY KEY,
  download_id     TEXT REFERENCES downloads(id) ON DELETE SET NULL,
  history_id      TEXT REFERENCES history(id) ON DELETE SET NULL,
  path            TEXT NOT NULL UNIQUE,
  title           TEXT NOT NULL,
  media_kind      TEXT NOT NULL CHECK (media_kind IN ('video','audio','image','other')),
  container       TEXT,
  size_bytes      INTEGER,
  duration_sec    REAL,
  width           INTEGER,
  height          INTEGER,
  thumbnail_path  TEXT,
  content_hash    TEXT,
  added_at        INTEGER NOT NULL,
  last_seen_at    INTEGER,
  missing_at      INTEGER
);
CREATE INDEX idx_library_added ON library_items(added_at DESC);
CREATE INDEX idx_library_kind ON library_items(media_kind, added_at DESC);
CREATE INDEX idx_library_missing ON library_items(missing_at);

CREATE TABLE job_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  download_id TEXT NOT NULL REFERENCES downloads(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,
  payload     TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX idx_job_events ON job_events(download_id, created_at DESC);

-- Kept for human inspection/backups. rusqlite_migration tracks the applied
-- version with `PRAGMA user_version`; this table mirrors it for operators.
CREATE TABLE schema_migrations (
  version    INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);
