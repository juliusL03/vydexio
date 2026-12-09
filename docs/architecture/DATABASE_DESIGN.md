# Database Design

SQLite 3.45+, bundled, opened **only** by the Rust core (ADR-003). File: `<app_data_dir>/vydexio.db`.
Preferences live in `tauri-plugin-store`, not here (ADR-004).

## Pragmas

```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous  = NORMAL;   -- good durability/speed for an app DB
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
```

## Schema — `0001_init.sql`

```sql
CREATE TABLE downloads (
  id              TEXT PRIMARY KEY,              -- uuid v7 (sortable)
  source_url      TEXT NOT NULL,
  canonical_url   TEXT,
  source_site     TEXT,
  title           TEXT NOT NULL,
  media_kind      TEXT NOT NULL CHECK (media_kind IN ('video','audio')),
  format_id       TEXT,
  quality_label   TEXT,                          -- "1080p", "320 kbps"
  container       TEXT,                          -- mp4, webm, mp3, m4a, opus
  output_name     TEXT NOT NULL,
  file_path       TEXT,
  file_size_bytes INTEGER,
  total_bytes     INTEGER,
  duration_sec    REAL,
  thumbnail_path  TEXT,
  status          TEXT NOT NULL CHECK (status IN
                    ('waiting','active','pausing','paused','canceling','canceled',
                     'converting','completed','failed','interrupted')),
  progress        REAL NOT NULL DEFAULT 0,        -- 0..1
  speed_bps       INTEGER,
  eta_sec         INTEGER,
  error_code      TEXT,
  error_message   TEXT,
  attempt         INTEGER NOT NULL DEFAULT 1,
  is_resumable    INTEGER NOT NULL DEFAULT 0,
  created_at      INTEGER NOT NULL,              -- unix ms UTC
  started_at      INTEGER,
  updated_at      INTEGER NOT NULL,
  completed_at    INTEGER
);
CREATE INDEX idx_downloads_status     ON downloads(status, created_at DESC);
CREATE INDEX idx_downloads_created    ON downloads(created_at DESC);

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
CREATE INDEX idx_history_time   ON history(occurred_at DESC);
CREATE INDEX idx_history_kind   ON history(media_kind, occurred_at DESC);
CREATE INDEX idx_history_outcome ON history(outcome);

CREATE TABLE library_items (
  id              TEXT PRIMARY KEY,
  download_id     TEXT REFERENCES downloads(id) ON DELETE SET NULL,
  history_id      TEXT REFERENCES history(id) ON DELETE SET NULL,
  path            TEXT NOT NULL UNIQUE,          -- canonical absolute
  title           TEXT NOT NULL,
  media_kind      TEXT NOT NULL CHECK (media_kind IN ('video','audio','image','other')),
  container       TEXT,
  size_bytes      INTEGER,
  duration_sec    REAL,
  width           INTEGER,
  height          INTEGER,
  thumbnail_path  TEXT,
  content_hash    TEXT,                          -- optional, sha256 for duplicate detection
  added_at        INTEGER NOT NULL,
  last_seen_at    INTEGER,
  missing_at      INTEGER                        -- non-null = file gone from disk
);
CREATE INDEX idx_library_added ON library_items(added_at DESC);
CREATE INDEX idx_library_kind  ON library_items(media_kind, added_at DESC);
CREATE INDEX idx_library_missing ON library_items(missing_at);

CREATE TABLE job_events (                        -- capped diagnostics, not user-facing
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  download_id TEXT NOT NULL REFERENCES downloads(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,                      -- state, error, retry, note
  payload    TEXT,                               -- JSON, redacted
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_job_events ON job_events(download_id, created_at DESC);

CREATE TABLE schema_migrations (
  version    INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);
```

## Design notes

- **`history` is append-only and independent of `downloads`.** Clearing the queue must not erase the historical
  record; deleting history must not delete files. `download_id` is `SET NULL` so history survives cleanup.
- **`library_items` is an index, not ownership.** A missing file sets `missing_at`; the row is never auto-deleted,
  because the user may reconnect an external drive.
- **`is_resumable`** records whether the source advertised range support. The UI must not show "resume" otherwise.
- **Status is a closed enum with CHECK constraints.** State transitions are validated in Rust (`domain/job.rs`);
  the DB constraint is the second line of defence.
- **No blobs.** Thumbnails are files in the app cache dir, referenced by path — keeps the DB small and backups cheap.
- **All timestamps are unix ms UTC.** Formatting is a view concern.

## State machine

```
waiting → active → (paused | converting | completed | failed | canceled)
active → interrupted        (crash/restart reconciliation)
paused → waiting            (resume)
converting → completed | failed
failed → waiting            (retry, attempt+1)
```
Illegal transitions are rejected, not coerced.

## Migrations

- `rusqlite_migration` with numbered SQL files under `src-tauri/src/db/migrations/`.
- Forward-only, one migration per change, never edited after merge.
- Every migration tested against a copy of the previous schema plus a round-trip smoke test.

## Retention and size control

- `job_events`: keep 30 days or 5 000 rows per download, whichever is smaller; pruned at startup.
- Progress writes are throttled (≤1 per 2 s per job) — a 2-hour download writes ~3 600 rows' worth of updates, not 100 000.
- Compaction: `VACUUM` only on explicit "optimize" or after a large history purge.
- Target: DB under ~20 MB for 10 000 history rows and 5 000 library items.

## Queries the UI needs (index-backed)

| Query | Index |
|---|---|
| Queue ordered by creation | `idx_downloads_status` |
| History search by title/site | `idx_history_time` + LIKE escape (FTS5 deferred to a later milestone) |
| History filter by kind/outcome | `idx_history_kind`, `idx_history_outcome` |
| Library grid sorted by added | `idx_library_added` |
| Library audio/video filter | `idx_library_kind` |
| Missing-file sweep | `idx_library_missing` |

FTS5 is intentionally **not** in the MVP; the dataset is small and `LIKE '%q%'` over an indexed subset is
adequate. Revisit only if history exceeds ~50 k rows.
