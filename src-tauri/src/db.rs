//! SQLite access. Rust is the only process that opens the database (ADR-003).
//!
//! Every list query is parameterized and cursor-paged by `(added_at, id)` —
//! never `OFFSET`. The aggregate queries used by the Overview run in one
//! statement so the renderer never counts rows.

use std::path::Path;

use rusqlite::types::Value;
use rusqlite::{Connection, Row, params_from_iter};
use rusqlite_migration::{M, Migrations};

use crate::error::{AppError, ErrorCode};
use crate::models::{
    DownloadJob, DownloadStats, HistoryEntry, LibraryItem, ListHistoryArgs, ListLibraryArgs,
    MediaKind, Page, Playlist, PlaylistItem, PlaylistKind,
};

const MIGRATIONS: &[M<'static>] = &[
    M::up(include_str!("db/migrations/0001_init.sql")),
    M::up(include_str!("db/migrations/0002_download_convert_to.sql")),
    M::up(include_str!("db/migrations/0003_playlists.sql")),
];

/// Opens the app database and applies the documented pragmas.
pub fn open(path: &Path) -> Result<Connection, AppError> {
    let connection = Connection::open(path)?;
    connection.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA foreign_keys = ON;
         PRAGMA busy_timeout = 5000;",
    )?;
    Ok(connection)
}

/// Forward-only migrations tracked by `PRAGMA user_version`.
pub fn migrate(connection: &mut Connection) -> Result<(), AppError> {
    let migrations = Migrations::new(MIGRATIONS.to_vec());
    migrations.to_latest(connection).map_err(|error| {
        AppError::internal("The local database could not be prepared.")
            .with_detail(error.to_string())
    })?;

    let version: i64 = connection.pragma_query_value(None, "user_version", |row| row.get(0))?;
    connection.execute(
        "INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?1, ?2)",
        rusqlite::params![version, now_ms()],
    )?;
    Ok(())
}

pub fn now_ms() -> i64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0)
}

/// Total / completed / active in one aggregate (SPECIFICATION §E).
pub fn download_stats(connection: &Connection) -> Result<DownloadStats, AppError> {
    let stats = connection.query_row(
        "SELECT
           (SELECT COUNT(*) FROM history) AS total,
           (SELECT COUNT(*) FROM history WHERE outcome = 'completed') AS completed,
           (SELECT COUNT(*) FROM downloads
              WHERE status NOT IN ('completed', 'failed', 'canceled')) AS active",
        [],
        |row| {
            Ok(DownloadStats {
                total: row.get::<_, i64>(0)? as u64,
                completed: row.get::<_, i64>(1)? as u64,
                active: row.get::<_, i64>(2)? as u64,
            })
        },
    )?;
    Ok(stats)
}

/// Inserts a `waiting` queue row. `output_name` is stored separately because the
/// title shown in the UI has no extension.
pub fn insert_download(
    connection: &Connection,
    job: &DownloadJob,
    output_name: &str,
) -> Result<(), AppError> {
    connection.execute(
        "INSERT INTO downloads (
           id, source_url, source_site, title, media_kind, format_id, quality_label,
           container, output_name, convert_to, status, progress, total_bytes, attempt, is_resumable,
           created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?16)",
        rusqlite::params![
            job.id,
            job.source_url,
            job.source_site,
            job.title,
            job.media_kind.as_str(),
            job.format_id,
            job.quality_label,
            job.container,
            output_name,
            job.convert_to,
            job.status,
            job.progress,
            job.total_bytes
                .map(|value| value.min(i64::MAX as u64) as i64),
            job.attempt,
            if job.is_resumable { 1 } else { 0 },
            job.created_at,
        ],
    )?;
    Ok(())
}

/// Columns `row_to_download` expects. Keep every read query in sync with this.
const DOWNLOAD_COLUMNS: &str = "id, source_url, source_site, title, media_kind, format_id,
    quality_label, container, convert_to, status, progress, speed_bps, eta_sec, total_bytes, file_path,
    error_code, error_message, attempt, is_resumable, created_at, completed_at";

pub fn get_download(connection: &Connection, id: &str) -> Result<Option<DownloadJob>, AppError> {
    let mut statement = connection.prepare(&format!(
        "SELECT {DOWNLOAD_COLUMNS} FROM downloads WHERE id = ?1"
    ))?;
    let mut rows = statement.query([id])?;
    match rows.next()? {
        Some(row) => Ok(Some(row_to_download(row)?)),
        None => Ok(None),
    }
}

pub fn get_download_output_name(
    connection: &Connection,
    id: &str,
) -> Result<Option<String>, AppError> {
    let mut statement = connection.prepare("SELECT output_name FROM downloads WHERE id = ?1")?;
    let mut rows = statement.query([id])?;
    match rows.next()? {
        Some(row) => Ok(Some(row.get(0)?)),
        None => Ok(None),
    }
}

fn bounded(value: u64) -> i64 {
    value.min(i64::MAX as u64) as i64
}

fn optional_bounded(value: Option<u64>) -> Option<i64> {
    value.map(bounded)
}

/// Moves an accepted job from `waiting` to `active`.
pub fn mark_download_active(
    connection: &Connection,
    id: &str,
) -> Result<Option<DownloadJob>, AppError> {
    let now = now_ms();
    connection.execute(
        "UPDATE downloads
            SET status = 'active',
                started_at = COALESCE(started_at, ?2),
                updated_at = ?2
          WHERE id = ?1 AND status = 'waiting'",
        rusqlite::params![id, now],
    )?;
    get_download(connection, id)
}

pub fn update_download_progress(
    connection: &Connection,
    id: &str,
    progress: f64,
    speed_bps: Option<u64>,
    eta_sec: Option<u64>,
    total_bytes: Option<u64>,
) -> Result<(), AppError> {
    connection.execute(
        "UPDATE downloads
            SET progress = ?2,
                speed_bps = ?3,
                eta_sec = ?4,
                total_bytes = COALESCE(?5, total_bytes),
                updated_at = ?6
          WHERE id = ?1
            AND status NOT IN ('completed', 'failed', 'canceled')",
        rusqlite::params![
            id,
            progress.clamp(0.0, 1.0),
            optional_bounded(speed_bps),
            optional_bounded(eta_sec),
            optional_bounded(total_bytes),
            now_ms(),
        ],
    )?;
    Ok(())
}

/// Persists a finished file and clears transient transfer fields.
pub fn complete_download(
    connection: &Connection,
    id: &str,
    path: &str,
    size_bytes: u64,
    container: Option<&str>,
) -> Result<Option<DownloadJob>, AppError> {
    let now = now_ms();
    connection.execute(
        "UPDATE downloads
            SET status = 'completed',
                progress = 1.0,
                file_path = ?2,
                file_size_bytes = ?3,
                container = COALESCE(?4, container),
                speed_bps = NULL,
                eta_sec = NULL,
                error_code = NULL,
                error_message = NULL,
                updated_at = ?5,
                completed_at = ?5
          WHERE id = ?1",
        rusqlite::params![id, path, bounded(size_bytes), container, now],
    )?;
    get_download(connection, id)
}

pub fn fail_download(
    connection: &Connection,
    id: &str,
    code: ErrorCode,
    message: &str,
    retryable: bool,
) -> Result<Option<DownloadJob>, AppError> {
    connection.execute(
        "UPDATE downloads
            SET status = 'failed',
                speed_bps = NULL,
                eta_sec = NULL,
                error_code = ?2,
                error_message = ?3,
                is_resumable = ?4,
                updated_at = ?5
          WHERE id = ?1
            AND status NOT IN ('completed', 'canceled')",
        rusqlite::params![
            id,
            wire_code(code),
            message,
            if retryable { 1 } else { 0 },
            now_ms(),
        ],
    )?;
    get_download(connection, id)
}

pub fn set_download_status(
    connection: &Connection,
    id: &str,
    status: &str,
    resumable: bool,
) -> Result<Option<DownloadJob>, AppError> {
    connection.execute(
        "UPDATE downloads
            SET status = ?2,
                is_resumable = ?3,
                speed_bps = NULL,
                eta_sec = NULL,
                updated_at = ?4
          WHERE id = ?1",
        rusqlite::params![id, status, if resumable { 1 } else { 0 }, now_ms()],
    )?;
    get_download(connection, id)
}

#[allow(dead_code)]
pub fn delete_download(connection: &Connection, id: &str) -> Result<(), AppError> {
    connection.execute("DELETE FROM downloads WHERE id = ?1", [id])?;
    Ok(())
}

/// Marks an active job as pausing. Returns the updated row when the transition is valid.
pub fn mark_download_pausing(
    connection: &Connection,
    id: &str,
) -> Result<Option<DownloadJob>, AppError> {
    let now = now_ms();
    connection.execute(
        "UPDATE downloads
            SET status = 'pausing',
                speed_bps = NULL,
                eta_sec = NULL,
                updated_at = ?2
          WHERE id = ?1 AND status = 'active'",
        rusqlite::params![id, now],
    )?;
    get_download(connection, id)
}

/// Marks a job paused. Waiting jobs can be paused directly (no engine process).
pub fn mark_download_paused(
    connection: &Connection,
    id: &str,
    resumable: bool,
) -> Result<Option<DownloadJob>, AppError> {
    let now = now_ms();
    connection.execute(
        "UPDATE downloads
            SET status = 'paused',
                is_resumable = ?2,
                speed_bps = NULL,
                eta_sec = NULL,
                updated_at = ?3
          WHERE id = ?1 AND status IN ('active', 'pausing', 'waiting', 'paused')",
        rusqlite::params![id, if resumable { 1 } else { 0 }, now],
    )?;
    get_download(connection, id)
}

/// Resets a terminal/interrupted/paused row for retry or resume. When `restart`
/// is true the partial progress is discarded and the attempt increments.
pub fn reset_download_for_retry(
    connection: &Connection,
    id: &str,
    restart: bool,
) -> Result<Option<DownloadJob>, AppError> {
    let now = now_ms();
    if restart {
        connection.execute(
            "UPDATE downloads
                SET status = 'waiting',
                    progress = 0.0,
                    speed_bps = NULL,
                    eta_sec = NULL,
                    error_code = NULL,
                    error_message = NULL,
                    attempt = attempt + 1,
                    updated_at = ?2,
                    completed_at = NULL
              WHERE id = ?1
                AND status IN ('failed', 'canceled', 'interrupted', 'paused', 'completed')",
            rusqlite::params![id, now],
        )?;
    } else {
        connection.execute(
            "UPDATE downloads
                SET status = 'waiting',
                    speed_bps = NULL,
                    eta_sec = NULL,
                    error_code = NULL,
                    error_message = NULL,
                    updated_at = ?2,
                    completed_at = NULL
              WHERE id = ?1
                AND status IN ('paused', 'interrupted', 'failed')",
            rusqlite::params![id, now],
        )?;
    }
    get_download(connection, id)
}

/// Removes terminal rows. Returns the number of removed rows.
pub fn clear_queue(connection: &Connection, scope: &str) -> Result<u64, AppError> {
    let sql = match scope {
        "completed" => "DELETE FROM downloads WHERE status = 'completed'",
        "all_terminal" => {
            "DELETE FROM downloads WHERE status IN ('completed', 'failed', 'canceled', 'interrupted')"
        }
        _ => {
            return Err(AppError::internal("Unknown clear scope."));
        }
    };
    let removed = connection.execute(sql, [])?;
    Ok(removed as u64)
}

/// On startup any active/pausing/converting row is orphaned (the engine is gone).
pub fn reconcile_interrupted(connection: &Connection) -> Result<Vec<DownloadJob>, AppError> {
    let now = now_ms();
    connection.execute(
        "UPDATE downloads
            SET status = 'interrupted',
                speed_bps = NULL,
                eta_sec = NULL,
                updated_at = ?1
          WHERE status IN ('active', 'pausing', 'converting', 'canceling')",
        rusqlite::params![now],
    )?;
    // Return interrupted rows for callers that want to emit events.
    let sql = format!(
        "SELECT {DOWNLOAD_COLUMNS} FROM downloads WHERE status = 'interrupted' ORDER BY created_at DESC, id DESC"
    );
    let mut statement = connection.prepare(&sql)?;
    let rows = statement.query_map([], row_to_download)?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn count_active_downloads(connection: &Connection) -> Result<u64, AppError> {
    let count: i64 = connection.query_row(
        "SELECT COUNT(*) FROM downloads WHERE status IN ('active', 'pausing', 'converting')",
        [],
        |row| row.get(0),
    )?;
    Ok(count.max(0) as u64)
}

pub fn list_waiting_downloads(
    connection: &Connection,
    limit: u64,
) -> Result<Vec<DownloadJob>, AppError> {
    let sql = format!(
        "SELECT {DOWNLOAD_COLUMNS} FROM downloads WHERE status = 'waiting' ORDER BY created_at ASC, id ASC LIMIT ?1"
    );
    let mut statement = connection.prepare(&sql)?;
    let rows = statement.query_map([limit as i64], row_to_download)?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

pub fn queue_counts(connection: &Connection) -> Result<(u64, u64), AppError> {
    let row: (i64, i64) = connection.query_row(
        "SELECT
            (SELECT COUNT(*) FROM downloads WHERE status IN ('active','pausing','converting')),
            (SELECT COUNT(*) FROM downloads WHERE status = 'waiting')",
        [],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;
    Ok((row.0.max(0) as u64, row.1.max(0) as u64))
}

/// Wire string for an `ErrorCode`, mirroring the serde rename table.
pub fn wire_code(code: ErrorCode) -> &'static str {
    match code {
        ErrorCode::InvalidUrl => "E_INVALID_URL",
        ErrorCode::UnsupportedScheme => "E_UNSUPPORTED_SCHEME",
        ErrorCode::BlockedHost => "E_BLOCKED_HOST",
        ErrorCode::Drm => "E_DRM",
        ErrorCode::AuthRequired => "E_AUTH_REQUIRED",
        ErrorCode::GeoBlocked => "E_GEO_BLOCKED",
        ErrorCode::Paywall => "E_PAYWALL",
        ErrorCode::NotFound => "E_NOT_FOUND",
        ErrorCode::NoFormats => "E_NO_FORMATS",
        ErrorCode::Network => "E_NETWORK",
        ErrorCode::Timeout => "E_TIMEOUT",
        ErrorCode::RateLimited => "E_RATE_LIMITED",
        ErrorCode::Permission => "E_PERMISSION",
        ErrorCode::PathInvalid => "E_PATH_INVALID",
        ErrorCode::DiskFull => "E_DISK_FULL",
        ErrorCode::Io => "E_IO",
        ErrorCode::Ffmpeg => "E_FFMPEG",
        ErrorCode::Canceled => "E_CANCELED",
        ErrorCode::EngineUnavailable => "E_ENGINE_UNAVAILABLE",
        ErrorCode::EngineCrash => "E_ENGINE_CRASH",
        ErrorCode::Internal => "E_INTERNAL",
    }
}

fn row_to_download(row: &Row<'_>) -> rusqlite::Result<DownloadJob> {
    let media_kind: String = row.get("media_kind")?;
    let error_code: Option<String> = row.get("error_code")?;
    let progress: f64 = row.get("progress")?;
    let total_bytes = row
        .get::<_, Option<i64>>("total_bytes")?
        .map(|value| value.max(0) as u64);
    let downloaded_bytes = total_bytes
        .filter(|_| progress > 0.0)
        .map(|total| (progress.clamp(0.0, 1.0) * total as f64).round() as u64);
    Ok(DownloadJob {
        id: row.get("id")?,
        title: row.get("title")?,
        source_url: row.get("source_url")?,
        source_site: row.get("source_site")?,
        media_kind: MediaKind::from_db(&media_kind),
        format_id: row.get("format_id")?,
        quality_label: row.get("quality_label")?,
        container: row.get("container")?,
        convert_to: row.get("convert_to")?,
        status: row.get("status")?,
        progress,
        speed_bps: row
            .get::<_, Option<i64>>("speed_bps")?
            .map(|value| value.max(0) as u64),
        eta_sec: row
            .get::<_, Option<i64>>("eta_sec")?
            .map(|value| value.max(0) as u64),
        downloaded_bytes,
        total_bytes,
        file_path: row.get("file_path")?,
        error_code: error_code.as_deref().and_then(ErrorCode::from_wire),
        error_message: row.get("error_message")?,
        attempt: row.get::<_, i64>("attempt")?.max(0) as u32,
        is_resumable: row.get::<_, i64>("is_resumable")? != 0,
        created_at: row.get("created_at")?,
        completed_at: row.get("completed_at")?,
    })
}

/// Newest-first queue snapshot used by bootstrapping and `list_queue`.
pub fn list_queue(connection: &Connection) -> Result<Vec<DownloadJob>, AppError> {
    let sql = format!("SELECT {DOWNLOAD_COLUMNS} FROM downloads ORDER BY created_at DESC, id DESC");
    let mut statement = connection.prepare(&sql)?;
    let rows = statement.query_map([], row_to_download)?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}

/// First run means no history **and** no library rows, so it self-heals.
pub fn first_run(connection: &Connection) -> Result<bool, AppError> {
    let (history, library): (i64, i64) = connection.query_row(
        "SELECT (SELECT COUNT(*) FROM history), (SELECT COUNT(*) FROM library_items)",
        [],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;
    Ok(history == 0 && library == 0)
}

pub fn library_bytes(connection: &Connection) -> Result<u64, AppError> {
    let bytes: i64 = connection.query_row(
        "SELECT COALESCE(SUM(size_bytes), 0) FROM library_items",
        [],
        |row| row.get(0),
    )?;
    Ok(bytes.max(0) as u64)
}

pub fn library_count(connection: &Connection) -> Result<u64, AppError> {
    let count: i64 =
        connection.query_row("SELECT COUNT(*) FROM library_items", [], |row| row.get(0))?;
    Ok(count.max(0) as u64)
}

/// True when the path is one of the indexed library rows (provenance check for
/// `open_file` / `reveal_in_folder`).
pub fn path_in_library(connection: &Connection, path: &str) -> Result<bool, AppError> {
    let exists: Option<i64> = connection
        .query_row(
            "SELECT 1 FROM library_items WHERE path = ?1 LIMIT 1",
            [path],
            |row| row.get(0),
        )
        .ok();
    Ok(exists.is_some())
}

fn row_to_history(row: &Row<'_>) -> rusqlite::Result<HistoryEntry> {
    let media_kind: String = row.get("media_kind")?;
    let error_code: Option<String> = row.get("error_code")?;
    Ok(HistoryEntry {
        id: row.get("id")?,
        title: row.get("title")?,
        source_url: row.get("source_url")?,
        source_site: row.get("source_site")?,
        media_kind: MediaKind::from_db(&media_kind),
        quality_label: row.get("quality_label")?,
        container: row.get("container")?,
        file_path: row.get("file_path")?,
        file_size_bytes: row
            .get::<_, Option<i64>>("file_size_bytes")?
            .map(|value| value.max(0) as u64),
        duration_sec: row.get("duration_sec")?,
        outcome: row.get("outcome")?,
        error_code: error_code.as_deref().and_then(ErrorCode::from_wire),
        occurred_at: row.get("occurred_at")?,
    })
}

#[allow(dead_code)]
pub fn insert_history_entry(connection: &Connection, entry: &HistoryEntry) -> Result<(), AppError> {
    connection.execute(
        "INSERT OR REPLACE INTO history (
            id, download_id, source_url, source_site, title, media_kind, quality_label,
            container, file_path, file_size_bytes, duration_sec, outcome, error_code, occurred_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
        rusqlite::params![
            entry.id,
            Option::<String>::None,
            entry.source_url,
            entry.source_site,
            entry.title,
            entry.media_kind.as_str(),
            entry.quality_label,
            entry.container,
            entry.file_path,
            entry.file_size_bytes.map(|v| v.min(i64::MAX as u64) as i64),
            entry.duration_sec,
            entry.outcome,
            entry.error_code.map(wire_code),
            entry.occurred_at,
        ],
    )?;
    Ok(())
}

pub fn record_history_for_download(
    connection: &Connection,
    job: &DownloadJob,
    outcome: &str,
) -> Result<(), AppError> {
    let now = now_ms();
    let id = format!("h:{}:{}", job.id, outcome);
    let file_name = job
        .file_path
        .as_deref()
        .and_then(|p| std::path::Path::new(p).file_name().and_then(|n| n.to_str()))
        .map(|s| s.to_string());
    // Store file name in title search context? No - title is already there; file_path stored.
    // Keep id deterministic to avoid duplicates from repeated terminal events.
    connection.execute(
        "INSERT OR IGNORE INTO history (
            id, download_id, source_url, source_site, title, media_kind, quality_label,
            container, file_path, file_size_bytes, duration_sec, outcome, error_code, occurred_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)",
        rusqlite::params![
            id,
            job.id,
            job.source_url,
            job.source_site,
            job.title,
            job.media_kind.as_str(),
            job.quality_label,
            job.container,
            job.file_path,
            job.total_bytes
                .or(job.downloaded_bytes)
                .map(|v| v.min(i64::MAX as u64) as i64),
            Option::<f64>::None,
            outcome,
            job.error_code.map(wire_code),
            job.completed_at.unwrap_or(now),
        ],
    )?;
    let _ = file_name;
    Ok(())
}

pub fn list_history(
    connection: &Connection,
    args: &ListHistoryArgs,
) -> Result<Page<HistoryEntry>, AppError> {
    let limit = args.limit.unwrap_or(50).clamp(1, 100) as usize;
    let sort = args.sort.as_deref().unwrap_or("newest");
    let mut clauses: Vec<String> = Vec::new();
    let mut values: Vec<Value> = Vec::new();

    if let Some(query) = args
        .query
        .as_deref()
        .map(str::trim)
        .filter(|q| !q.is_empty())
    {
        clauses.push("(title LIKE ? ESCAPE '\\' OR source_site LIKE ? ESCAPE '\\' OR file_path LIKE ? ESCAPE '\\')".to_string());
        let like = format!("%{}%", escape_like(query));
        values.push(Value::Text(like.clone()));
        values.push(Value::Text(like.clone()));
        values.push(Value::Text(like));
    }
    if let Some(kind) = args
        .kind
        .as_deref()
        .filter(|k| matches!(*k, "video" | "audio"))
    {
        clauses.push("media_kind = ?".to_string());
        values.push(Value::Text(kind.to_string()));
    }
    if let Some(outcome) = args
        .outcome
        .as_deref()
        .filter(|o| matches!(*o, "completed" | "failed" | "canceled" | "restricted"))
    {
        clauses.push("outcome = ?".to_string());
        values.push(Value::Text(outcome.to_string()));
    }

    let filter = if clauses.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", clauses.join(" AND "))
    };

    let total: i64 = connection.query_row(
        &format!("SELECT COUNT(*) FROM history {filter}"),
        params_from_iter(values.iter()),
        |row| row.get(0),
    )?;

    let mut page_values = values;
    let mut cursor_clause = String::new();
    match sort {
        "oldest" => {
            if let Some((ts, id)) = args.cursor.as_deref().and_then(parse_cursor) {
                cursor_clause = format!(
                    "{} (occurred_at, id) > (?, ?)",
                    if filter.is_empty() { "WHERE" } else { "AND" }
                );
                page_values.push(Value::Integer(ts));
                page_values.push(Value::Text(id));
            }
        }
        "largest" => {
            // cursor: size:occurred_at:id (size may be empty)
            if let Some(cursor) = args.cursor.as_deref() {
                let mut parts = cursor.splitn(3, ':');
                let size = parts
                    .next()
                    .and_then(|v| v.parse::<i64>().ok())
                    .unwrap_or(i64::MAX);
                let ts = parts
                    .next()
                    .and_then(|v| v.parse::<i64>().ok())
                    .unwrap_or(i64::MAX);
                let id = parts.next().unwrap_or("").to_string();
                cursor_clause = format!(
                    "{} (COALESCE(file_size_bytes,-1), occurred_at, id) < (?, ?, ?)",
                    if filter.is_empty() { "WHERE" } else { "AND" }
                );
                page_values.push(Value::Integer(size));
                page_values.push(Value::Integer(ts));
                page_values.push(Value::Text(id));
            }
        }
        _ => {
            // newest
            if let Some((ts, id)) = args.cursor.as_deref().and_then(parse_cursor) {
                cursor_clause = format!(
                    "{} (occurred_at, id) < (?, ?)",
                    if filter.is_empty() { "WHERE" } else { "AND" }
                );
                page_values.push(Value::Integer(ts));
                page_values.push(Value::Text(id));
            }
        }
    }
    page_values.push(Value::Integer((limit + 1) as i64));

    let order = match sort {
        "oldest" => "ORDER BY occurred_at ASC, id ASC",
        "largest" => "ORDER BY COALESCE(file_size_bytes,-1) DESC, occurred_at DESC, id DESC",
        _ => "ORDER BY occurred_at DESC, id DESC",
    };
    let sql = format!(
        "SELECT id, source_url, source_site, title, media_kind, quality_label, container, file_path,
                file_size_bytes, duration_sec, outcome, error_code, occurred_at
         FROM history
         {filter} {cursor_clause}
         {order}
         LIMIT ?"
    );
    let mut statement = connection.prepare(&sql)?;
    let rows = statement.query_map(params_from_iter(page_values.iter()), row_to_history)?;
    let mut items: Vec<HistoryEntry> = rows.collect::<rusqlite::Result<_>>()?;
    let next_cursor = if items.len() > limit {
        items.truncate(limit);
        items.last().map(|item| match sort {
            "largest" => format!(
                "{}:{}:{}",
                item.file_size_bytes.map(|v| v as i64).unwrap_or(-1),
                item.occurred_at,
                item.id
            ),
            _ => format!("{}:{}", item.occurred_at, item.id),
        })
    } else {
        None
    };
    Ok(Page {
        items,
        next_cursor,
        total: total.max(0) as u64,
    })
}

pub fn remove_history_entry(connection: &Connection, id: &str) -> Result<bool, AppError> {
    let removed = connection.execute("DELETE FROM history WHERE id = ?1", rusqlite::params![id])?;
    Ok(removed > 0)
}

pub fn clear_history(connection: &Connection) -> Result<u64, AppError> {
    let removed = connection.execute("DELETE FROM history", [])?;
    Ok(removed as u64)
}

pub fn record_restriction(
    connection: &Connection,
    url: &str,
    source_site: Option<&str>,
    title: &str,
    media_kind: &str,
    error_code: ErrorCode,
) -> Result<(), AppError> {
    let now = now_ms();
    let id = format!(
        "h:restriction:{}:{}",
        now,
        url.chars().take(48).collect::<String>()
    );
    connection.execute(
        "INSERT INTO history (
            id, download_id, source_url, source_site, title, media_kind, quality_label,
            container, file_path, file_size_bytes, duration_sec, outcome, error_code, occurred_at
        ) VALUES (?1, NULL, ?2, ?3, ?4, ?5, NULL, NULL, NULL, NULL, NULL, 'restricted', ?6, ?7)",
        rusqlite::params![
            id,
            url,
            source_site,
            title,
            media_kind,
            wire_code(error_code),
            now
        ],
    )?;
    Ok(())
}

fn row_to_library(row: &Row<'_>) -> rusqlite::Result<LibraryItem> {
    let kind = row.get::<_, String>("media_kind")?;
    Ok(LibraryItem {
        id: row.get("id")?,
        path: row.get("path")?,
        title: row.get("title")?,
        media_kind: match kind.as_str() {
            "audio" => MediaKind::Audio,
            "image" => MediaKind::Image,
            "other" => MediaKind::Other,
            _ => MediaKind::Video,
        },
        container: row.get("container")?,
        size_bytes: row
            .get::<_, Option<i64>>("size_bytes")?
            .map(|value| value as u64),
        duration_sec: row.get("duration_sec")?,
        width: row
            .get::<_, Option<i64>>("width")?
            .map(|value| value as u32),
        height: row
            .get::<_, Option<i64>>("height")?
            .map(|value| value as u32),
        thumbnail_path: row.get("thumbnail_path")?,
        added_at: row.get("added_at")?,
        missing: row
            .get::<_, Option<i64>>("missing_at")?
            .is_some_and(|value| value > 0),
    })
}

fn escape_like(input: &str) -> String {
    input
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_")
}

fn filter_clause(args: &ListLibraryArgs) -> (String, Vec<Value>) {
    let mut clauses: Vec<&str> = Vec::new();
    let mut values: Vec<Value> = Vec::new();

    if let Some(query) = args
        .query
        .as_deref()
        .map(str::trim)
        .filter(|q| !q.is_empty())
    {
        clauses.push("title LIKE ? ESCAPE '\\'");
        values.push(Value::Text(format!("%{}%", escape_like(query))));
    }

    if let Some(kind) = args.kind.as_deref()
        && matches!(kind, "video" | "audio" | "image" | "other")
    {
        clauses.push("media_kind = ?");
        values.push(Value::Text(kind.to_string()));
    }

    if clauses.is_empty() {
        (String::new(), values)
    } else {
        (format!("WHERE {}", clauses.join(" AND ")), values)
    }
}

fn parse_cursor(cursor: &str) -> Option<(i64, String)> {
    let (added_at, id) = cursor.split_once(':')?;
    Some((added_at.parse().ok()?, id.to_string()))
}

fn parse_largest_cursor(cursor: &str) -> Option<(i64, i64, String)> {
    let mut parts = cursor.splitn(3, ':');
    let size = parts.next()?.parse().ok()?;
    let added_at = parts.next()?.parse().ok()?;
    let id = parts.next()?.to_string();
    Some((size, added_at, id))
}

fn parse_name_cursor(cursor: &str) -> Option<(String, String)> {
    let (name, id) = cursor.split_once('\0')?;
    Some((name.to_string(), id.to_string()))
}

/// Cursor page. `limit + 1` rows are fetched so the presence of another page
/// is known without a second query.
pub fn list_library(
    connection: &Connection,
    args: &ListLibraryArgs,
) -> Result<Page<LibraryItem>, AppError> {
    let limit = args.limit.unwrap_or(50).clamp(1, 100) as usize;
    let sort = args.sort.as_deref().unwrap_or("newest");
    let (filter, filter_values) = filter_clause(args);

    let total: i64 = connection.query_row(
        &format!("SELECT COUNT(*) FROM library_items {filter}"),
        params_from_iter(filter_values.iter()),
        |row| row.get(0),
    )?;

    let mut page_values = filter_values;
    let mut cursor_clause = String::new();
    let (order_sql, cursor_sql) = match sort {
        "oldest" => (
            "ORDER BY added_at ASC, id ASC".to_string(),
            Some(("added_at", ">", false)),
        ),
        "largest" => (
            "ORDER BY COALESCE(size_bytes, -1) DESC, added_at DESC, id DESC".to_string(),
            None,
        ),
        "name" => ("ORDER BY lower(title) ASC, id ASC".to_string(), None),
        _ => (
            "ORDER BY added_at DESC, id DESC".to_string(),
            Some(("added_at", "<", false)),
        ),
    };

    if let Some((field, op, _)) = cursor_sql
        && let Some((added_at, id)) = args.cursor.as_deref().and_then(parse_cursor)
    {
        cursor_clause = format!(
            "{} ({field}, id) {op} (?, ?)",
            if filter.is_empty() { "WHERE" } else { "AND" }
        );
        page_values.push(Value::Integer(added_at));
        page_values.push(Value::Text(id));
    } else if sort == "largest"
        && let Some((size, added_at, id)) = args.cursor.as_deref().and_then(parse_largest_cursor)
    {
        cursor_clause = format!(
            "{} (COALESCE(size_bytes, -1), added_at, id) < (?, ?, ?)",
            if filter.is_empty() { "WHERE" } else { "AND" }
        );
        page_values.push(Value::Integer(size));
        page_values.push(Value::Integer(added_at));
        page_values.push(Value::Text(id));
    } else if sort == "name"
        && let Some((name, id)) = args.cursor.as_deref().and_then(parse_name_cursor)
    {
        cursor_clause = format!(
            "{} (lower(title), id) > (?, ?)",
            if filter.is_empty() { "WHERE" } else { "AND" }
        );
        page_values.push(Value::Text(name));
        page_values.push(Value::Text(id));
    }

    page_values.push(Value::Integer((limit + 1) as i64));

    let sql = format!(
        "SELECT id, path, title, media_kind, container, size_bytes, duration_sec,
                width, height, thumbnail_path, added_at, missing_at
         FROM library_items
         {filter} {cursor_clause}
         {order_sql}
         LIMIT ?"
    );

    let mut statement = connection.prepare(&sql)?;
    let rows = statement.query_map(params_from_iter(page_values.iter()), row_to_library)?;
    let mut items: Vec<LibraryItem> = rows.collect::<rusqlite::Result<_>>()?;

    let next_cursor = if items.len() > limit {
        items.truncate(limit);
        items.last().map(|item| match sort {
            "largest" => format!(
                "{}:{}:{}",
                item.size_bytes.unwrap_or(0) as i64,
                item.added_at,
                item.id
            ),
            "name" => format!("{}\0{}", item.title.to_lowercase(), item.id),
            _ => format!("{}:{}", item.added_at, item.id),
        })
    } else {
        None
    };

    Ok(Page {
        items,
        next_cursor,
        total: total.max(0) as u64,
    })
}

pub fn index_completed_download(connection: &Connection, job_id: &str) -> Result<(), AppError> {
    let now = now_ms();
    connection.execute(
        "INSERT INTO library_items (
           id, download_id, path, title, media_kind, container, size_bytes, duration_sec, added_at, last_seen_at, missing_at
         )
         SELECT
           'lib:' || d.id,
           d.id,
           d.file_path,
           d.title,
           d.media_kind,
           d.container,
           COALESCE(d.file_size_bytes, d.total_bytes),
           d.duration_sec,
           COALESCE(d.completed_at, ?2),
           ?2,
           NULL
         FROM downloads d
         WHERE d.id = ?1 AND d.file_path IS NOT NULL AND d.status = 'completed'
         ON CONFLICT(path) DO UPDATE SET
           download_id = excluded.download_id,
           title = excluded.title,
           media_kind = excluded.media_kind,
           container = excluded.container,
           size_bytes = excluded.size_bytes,
           duration_sec = COALESCE(excluded.duration_sec, library_items.duration_sec),
           last_seen_at = excluded.last_seen_at,
           missing_at = NULL",
        rusqlite::params![job_id, now],
    )?;
    Ok(())
}

pub fn refresh_library(
    connection: &Connection,
    _download_folder: &str,
) -> Result<(u64, u64), AppError> {
    let now = now_ms();
    let mut statement = connection.prepare("SELECT id, path, missing_at FROM library_items")?;
    let rows = statement.query_map([], |row| {
        Ok((
            row.get::<_, String>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, Option<i64>>(2)?,
        ))
    })?;
    let mut scanned = 0u64;
    let mut missing = 0u64;
    for row in rows {
        let (id, path, missing_at) = row?;
        scanned += 1;
        let exists = std::path::Path::new(&path).exists();
        if exists {
            connection.execute(
                "UPDATE library_items SET last_seen_at = ?2, missing_at = NULL WHERE id = ?1",
                rusqlite::params![id, now],
            )?;
        } else {
            missing += 1;
            if missing_at.is_none() {
                connection.execute(
                    "UPDATE library_items SET missing_at = ?2 WHERE id = ?1",
                    rusqlite::params![id, now],
                )?;
            }
        }
    }

    // Index completed downloads that are not in library yet.
    connection.execute(
        "INSERT OR IGNORE INTO library_items (
           id, download_id, path, title, media_kind, container, size_bytes, duration_sec, added_at, last_seen_at, missing_at
         )
         SELECT
           'lib:' || d.id, d.id, d.file_path, d.title, d.media_kind, d.container,
           COALESCE(d.file_size_bytes, d.total_bytes), d.duration_sec,
           COALESCE(d.completed_at, d.updated_at), ?1, NULL
         FROM downloads d
         WHERE d.status = 'completed' AND d.file_path IS NOT NULL",
        rusqlite::params![now],
    )?;

    Ok((scanned, missing))
}

pub fn get_library_item(
    connection: &Connection,
    id: &str,
) -> Result<Option<LibraryItem>, AppError> {
    let mut statement = connection.prepare(
        "SELECT id, path, title, media_kind, container, size_bytes, duration_sec,
                width, height, thumbnail_path, added_at, missing_at
         FROM library_items WHERE id = ?1",
    )?;
    let mut rows = statement.query_map([id], row_to_library)?;
    match rows.next() {
        Some(row) => Ok(Some(row?)),
        None => Ok(None),
    }
}

pub fn remove_library_item(connection: &Connection, id: &str) -> Result<bool, AppError> {
    let changed = connection.execute("DELETE FROM library_items WHERE id = ?1", [id])?;
    Ok(changed > 0)
}

pub fn mark_library_missing(connection: &Connection, id: &str) -> Result<(), AppError> {
    connection.execute(
        "UPDATE library_items SET missing_at = ?2 WHERE id = ?1 AND missing_at IS NULL",
        rusqlite::params![id, now_ms()],
    )?;
    Ok(())
}

pub fn library_footer_stats(connection: &Connection) -> Result<(u64, u64), AppError> {
    let (count, bytes): (i64, i64) = connection.query_row(
        "SELECT COUNT(*), COALESCE(SUM(COALESCE(size_bytes, 0)), 0) FROM library_items WHERE missing_at IS NULL",
        [],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;
    Ok((count.max(0) as u64, bytes.max(0) as u64))
}

pub fn list_playlists(connection: &Connection) -> Result<Vec<Playlist>, AppError> {
    let mut statement = connection.prepare(
        "SELECT p.id, p.name, p.kind, p.created_at, p.updated_at,
                (SELECT COUNT(*) FROM playlist_items pi WHERE pi.playlist_id = p.id) AS item_count
           FROM playlists p
          ORDER BY CASE p.kind WHEN 'folder' THEN 0 WHEN 'playlist' THEN 1 ELSE 2 END,
                   p.updated_at DESC, p.id DESC",
    )?;
    let rows = statement.query_map([], |row| {
        Ok(Playlist {
            id: row.get(0)?,
            name: row.get(1)?,
            kind: PlaylistKind::from_db(&row.get::<_, String>(2)?),
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
            item_count: row.get::<_, i64>(5)? as u64,
        })
    })?;
    rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
}

pub fn create_playlist(
    connection: &Connection,
    name: &str,
    kind: PlaylistKind,
) -> Result<Playlist, AppError> {
    let name = name.trim();
    if name.is_empty() {
        return Err(AppError::new(ErrorCode::InvalidUrl, "Name is required.").retryable(false));
    }
    let name = name.chars().take(80).collect::<String>();
    let id = uuid::Uuid::new_v4().to_string();
    let now = now_ms();
    connection.execute(
        "INSERT INTO playlists (id, name, kind, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)",
        rusqlite::params![id, name, kind.as_str(), now],
    )?;
    Ok(Playlist {
        id,
        name,
        kind,
        created_at: now,
        updated_at: now,
        item_count: 0,
    })
}

pub fn rename_playlist(
    connection: &Connection,
    id: &str,
    name: &str,
) -> Result<Playlist, AppError> {
    let name = name.trim();
    if name.is_empty() {
        return Err(AppError::new(ErrorCode::InvalidUrl, "Name is required.").retryable(false));
    }
    let name = name.chars().take(80).collect::<String>();
    let now = now_ms();
    let changed = connection.execute(
        "UPDATE playlists SET name = ?2, updated_at = ?3 WHERE id = ?1",
        rusqlite::params![id, name, now],
    )?;
    if changed == 0 {
        return Err(AppError::new(ErrorCode::NotFound, "Playlist not found.").retryable(false));
    }
    get_playlist(connection, id)?
        .ok_or_else(|| AppError::new(ErrorCode::NotFound, "Playlist not found.").retryable(false))
}

pub fn get_playlist(connection: &Connection, id: &str) -> Result<Option<Playlist>, AppError> {
    let mut statement = connection.prepare(
        "SELECT p.id, p.name, p.kind, p.created_at, p.updated_at,
                (SELECT COUNT(*) FROM playlist_items pi WHERE pi.playlist_id = p.id) AS item_count
           FROM playlists p WHERE p.id = ?1",
    )?;
    let mut rows = statement.query([id])?;
    match rows.next()? {
        Some(row) => Ok(Some(Playlist {
            id: row.get(0)?,
            name: row.get(1)?,
            kind: PlaylistKind::from_db(&row.get::<_, String>(2)?),
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
            item_count: row.get::<_, i64>(5)? as u64,
        })),
        None => Ok(None),
    }
}

pub fn delete_playlist(connection: &Connection, id: &str) -> Result<bool, AppError> {
    let changed = connection.execute("DELETE FROM playlists WHERE id = ?1", [id])?;
    Ok(changed > 0)
}

pub fn list_playlist_items(
    connection: &Connection,
    playlist_id: &str,
) -> Result<Vec<PlaylistItem>, AppError> {
    let mut statement = connection.prepare(
        "SELECT pi.id, pi.playlist_id, pi.library_item_id, pi.position, pi.added_at,
                l.title, l.path, l.media_kind, l.container, l.size_bytes, l.duration_sec,
                l.thumbnail_path, l.missing_at
           FROM playlist_items pi
           JOIN library_items l ON l.id = pi.library_item_id
          WHERE pi.playlist_id = ?1
          ORDER BY pi.position ASC, pi.added_at ASC, pi.id ASC",
    )?;
    let rows = statement.query_map([playlist_id], |row| {
        Ok(PlaylistItem {
            id: row.get(0)?,
            playlist_id: row.get(1)?,
            library_item_id: row.get(2)?,
            position: row.get(3)?,
            added_at: row.get(4)?,
            title: row.get(5)?,
            path: row.get(6)?,
            media_kind: MediaKind::from_db(&row.get::<_, String>(7)?),
            container: row.get(8)?,
            size_bytes: row.get::<_, Option<i64>>(9)?.map(|v| v as u64),
            duration_sec: row.get(10)?,
            thumbnail_path: row.get(11)?,
            missing: row.get::<_, Option<i64>>(12)?.is_some(),
        })
    })?;
    rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
}

pub fn add_to_playlist(
    connection: &Connection,
    playlist_id: &str,
    library_item_id: &str,
) -> Result<PlaylistItem, AppError> {
    // Ensure playlist and library item exist.
    if get_playlist(connection, playlist_id)?.is_none() {
        return Err(AppError::new(ErrorCode::NotFound, "Playlist not found.").retryable(false));
    }
    let exists: Option<String> = connection
        .query_row(
            "SELECT id FROM library_items WHERE id = ?1",
            [library_item_id],
            |row| row.get(0),
        )
        .ok();
    if exists.is_none() {
        return Err(AppError::new(ErrorCode::NotFound, "Library item not found.").retryable(false));
    }

    let now = now_ms();
    let next_pos: i64 = connection.query_row(
        "SELECT COALESCE(MAX(position), -1) + 1 FROM playlist_items WHERE playlist_id = ?1",
        [playlist_id],
        |row| row.get(0),
    )?;
    let id = uuid::Uuid::new_v4().to_string();
    connection.execute(
        "INSERT OR IGNORE INTO playlist_items (id, playlist_id, library_item_id, position, added_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![id, playlist_id, library_item_id, next_pos, now],
    )?;
    // Touch playlist updated_at.
    connection.execute(
        "UPDATE playlists SET updated_at = ?2 WHERE id = ?1",
        rusqlite::params![playlist_id, now],
    )?;

    // Return the row (existing or new).
    let mut statement = connection.prepare(
        "SELECT pi.id, pi.playlist_id, pi.library_item_id, pi.position, pi.added_at,
                l.title, l.path, l.media_kind, l.container, l.size_bytes, l.duration_sec,
                l.thumbnail_path, l.missing_at
           FROM playlist_items pi
           JOIN library_items l ON l.id = pi.library_item_id
          WHERE pi.playlist_id = ?1 AND pi.library_item_id = ?2
          LIMIT 1",
    )?;
    let mut rows = statement.query(rusqlite::params![playlist_id, library_item_id])?;
    match rows.next()? {
        Some(row) => Ok(PlaylistItem {
            id: row.get(0)?,
            playlist_id: row.get(1)?,
            library_item_id: row.get(2)?,
            position: row.get(3)?,
            added_at: row.get(4)?,
            title: row.get(5)?,
            path: row.get(6)?,
            media_kind: MediaKind::from_db(&row.get::<_, String>(7)?),
            container: row.get(8)?,
            size_bytes: row.get::<_, Option<i64>>(9)?.map(|v| v as u64),
            duration_sec: row.get(10)?,
            thumbnail_path: row.get(11)?,
            missing: row.get::<_, Option<i64>>(12)?.is_some(),
        }),
        None => Err(AppError::internal("Playlist item could not be loaded.")),
    }
}

pub fn remove_from_playlist(
    connection: &Connection,
    playlist_id: &str,
    item_id: &str,
) -> Result<bool, AppError> {
    let changed = connection.execute(
        "DELETE FROM playlist_items WHERE id = ?1 AND playlist_id = ?2",
        rusqlite::params![item_id, playlist_id],
    )?;
    if changed > 0 {
        connection.execute(
            "UPDATE playlists SET updated_at = ?2 WHERE id = ?1",
            rusqlite::params![playlist_id, now_ms()],
        )?;
    }
    Ok(changed > 0)
}

pub fn reorder_playlist_item(
    connection: &Connection,
    playlist_id: &str,
    item_id: &str,
    new_position: i64,
) -> Result<bool, AppError> {
    let now = now_ms();
    // Simple reindex: get ordered ids, move target, then rewrite positions.
    let mut statement = connection.prepare(
        "SELECT id FROM playlist_items WHERE playlist_id = ?1 ORDER BY position ASC, added_at ASC, id ASC",
    )?;
    let mut ids: Vec<String> = statement
        .query_map([playlist_id], |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;
    let Some(old_index) = ids.iter().position(|v| v == item_id) else {
        return Ok(false);
    };
    ids.remove(old_index);
    let insert_at = (new_position.max(0) as usize).min(ids.len());
    ids.insert(insert_at, item_id.to_string());
    for (index, id) in ids.iter().enumerate() {
        connection.execute(
            "UPDATE playlist_items SET position = ?3 WHERE id = ?1 AND playlist_id = ?2",
            rusqlite::params![id, playlist_id, index as i64],
        )?;
    }
    connection.execute(
        "UPDATE playlists SET updated_at = ?2 WHERE id = ?1",
        rusqlite::params![playlist_id, now],
    )?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn migrated() -> Connection {
        let mut connection = Connection::open_in_memory().expect("in-memory database");
        migrate(&mut connection).expect("migrations apply");
        connection
    }

    fn insert_library(
        connection: &Connection,
        id: &str,
        title: &str,
        added_at: i64,
        missing: bool,
    ) {
        connection
            .execute(
                "INSERT INTO library_items
                   (id, path, title, media_kind, container, size_bytes, added_at, missing_at)
                 VALUES (?1, ?2, ?3, 'video', 'mp4', 1024, ?4, ?5)",
                rusqlite::params![
                    id,
                    format!("/tmp/{id}.mp4"),
                    title,
                    added_at,
                    if missing { Some(added_at) } else { None }
                ],
            )
            .expect("insert library row");
    }

    #[test]
    fn migrations_create_every_table_and_record_the_version() {
        let connection = migrated();
        let version: i64 = connection
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .expect("user_version");
        let recorded: i64 = connection
            .query_row("SELECT COUNT(*) FROM schema_migrations", [], |row| {
                row.get(0)
            })
            .expect("migration log");
        let tables: i64 = connection
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'
                   AND name IN ('downloads','history','library_items','job_events','schema_migrations')",
                [],
                |row| row.get(0),
            )
            .expect("table count");

        assert!(version >= 1);
        assert_eq!(recorded, 1);
        assert_eq!(tables, 5);
    }

    #[test]
    fn first_run_clears_itself_in_both_directions() {
        let connection = migrated();
        assert!(first_run(&connection).expect("fresh database"));

        insert_library(&connection, "l1", "One", 1, false);
        assert!(!first_run(&connection).expect("library makes it non-first-run"));

        let connection = migrated();
        connection
            .execute(
                "INSERT INTO history
                   (id, source_url, title, media_kind, outcome, occurred_at)
                 VALUES ('h1', 'https://example.com/a.mp4', 'A', 'video', 'completed', 1)",
                [],
            )
            .expect("insert history");
        assert!(!first_run(&connection).expect("history makes it non-first-run"));
    }

    #[test]
    fn stats_are_aggregated_in_one_query() {
        let connection = migrated();
        connection
            .execute_batch(
                "INSERT INTO history (id, source_url, title, media_kind, outcome, occurred_at)
                   VALUES ('h1','https://example.com/a','A','video','completed',1),
                          ('h2','https://example.com/b','B','audio','failed',2),
                          ('h3','https://example.com/c','C','video','completed',3);
                 INSERT INTO downloads
                   (id, source_url, title, media_kind, output_name, status, created_at, updated_at)
                   VALUES ('d1','https://example.com/a','A','video','a.mp4','active',1,1),
                          ('d2','https://example.com/b','B','video','b.mp4','completed',1,1),
                          ('d3','https://example.com/c','C','video','c.mp4','waiting',1,1);",
            )
            .expect("seed rows");

        let stats = download_stats(&connection).expect("stats");
        assert_eq!(stats.total, 3);
        assert_eq!(stats.completed, 2);
        assert_eq!(stats.active, 2);
    }

    #[test]
    fn library_pages_newest_first_with_a_cursor() {
        let connection = migrated();
        insert_library(&connection, "a", "Alpha", 100, false);
        insert_library(&connection, "b", "Bravo", 300, false);
        insert_library(&connection, "c", "Charlie", 200, true);

        let first = list_library(
            &connection,
            &ListLibraryArgs {
                limit: Some(2),
                ..Default::default()
            },
        )
        .expect("first page");
        assert_eq!(first.total, 3);
        assert_eq!(
            first
                .items
                .iter()
                .map(|item| item.title.as_str())
                .collect::<Vec<_>>(),
            vec!["Bravo", "Charlie"]
        );
        assert!(first.items[1].missing);
        assert_eq!(first.next_cursor.as_deref(), Some("200:c"));

        let second = list_library(
            &connection,
            &ListLibraryArgs {
                limit: Some(2),
                cursor: first.next_cursor,
                ..Default::default()
            },
        )
        .expect("second page");
        assert_eq!(
            second
                .items
                .iter()
                .map(|item| item.title.as_str())
                .collect::<Vec<_>>(),
            vec!["Alpha"]
        );
        assert!(second.next_cursor.is_none());
    }

    #[test]
    fn library_search_escapes_like_wildcards() {
        let connection = migrated();
        insert_library(&connection, "a", "100% real", 1, false);
        insert_library(&connection, "b", "something else", 2, false);

        let page = list_library(
            &connection,
            &ListLibraryArgs {
                query: Some("100%".into()),
                ..Default::default()
            },
        )
        .expect("search page");
        assert_eq!(page.total, 1);
        assert_eq!(page.items[0].title, "100% real");
    }

    fn sample_job(id: &str) -> DownloadJob {
        DownloadJob {
            id: id.into(),
            title: "Alpine escape".into(),
            source_url: "https://media.example.org/alpine.mp4".into(),
            source_site: Some("media.example.org".into()),
            media_kind: MediaKind::Video,
            format_id: Some("v-1080".into()),
            quality_label: None,
            container: Some("mp4".into()),
            convert_to: None,
            status: "waiting".into(),
            progress: 0.0,
            speed_bps: None,
            eta_sec: None,
            downloaded_bytes: None,
            total_bytes: Some(248_000_000),
            file_path: None,
            error_code: None,
            error_message: None,
            attempt: 1,
            is_resumable: true,
            created_at: 1_000,
            completed_at: None,
        }
    }

    #[test]
    fn convert_target_round_trips_on_the_queue_row() {
        let connection = migrated();
        let mut job = sample_job("d1");
        job.media_kind = MediaKind::Audio;
        job.convert_to = Some("mp3".into());
        insert_download(&connection, &job, "song.mp3").expect("insert");

        let stored = get_download(&connection, "d1")
            .expect("get")
            .expect("job exists");
        assert_eq!(stored.convert_to.as_deref(), Some("mp3"));
    }

    #[test]
    fn inserts_a_waiting_row_and_lists_it() {
        let connection = migrated();
        let job = sample_job("d1");
        insert_download(&connection, &job, "Alpine escape.mp4").expect("insert");

        let queue = list_queue(&connection).expect("queue");
        assert_eq!(queue.len(), 1);
        assert_eq!(queue[0].id, "d1");
        assert_eq!(queue[0].status, "waiting");
        assert_eq!(queue[0].title, "Alpine escape");
        assert_eq!(queue[0].source_site.as_deref(), Some("media.example.org"));
        assert_eq!(queue[0].total_bytes, Some(248_000_000));
        assert!(queue[0].is_resumable);

        let output: String = connection
            .query_row(
                "SELECT output_name FROM downloads WHERE id = 'd1'",
                [],
                |row| row.get(0),
            )
            .expect("output name");
        assert_eq!(output, "Alpine escape.mp4");

        let stats = download_stats(&connection).expect("stats");
        assert_eq!(stats.active, 1);
    }

    #[test]
    fn queue_rows_round_trip_error_fields() {
        let connection = migrated();
        connection
            .execute(
                "INSERT INTO downloads
                   (id, source_url, title, media_kind, output_name, status, progress, attempt,
                    is_resumable, created_at, updated_at, error_code, error_message)
                 VALUES ('d2','https://example.com/a.mp4','A','video','a.mp4','failed',0.5,2,0,5,5,
                         'E_NETWORK','Connection reset')",
                [],
            )
            .expect("insert failed row");

        let queue = list_queue(&connection).expect("queue");
        assert_eq!(queue[0].error_code, Some(ErrorCode::Network));
        assert_eq!(queue[0].error_message.as_deref(), Some("Connection reset"));
        assert_eq!(queue[0].attempt, 2);
        assert!(!queue[0].is_resumable);
    }

    #[test]
    fn oldest_sort_reverses_the_cursor_direction() {
        let connection = migrated();
        insert_library(&connection, "a", "Alpha", 100, false);
        insert_library(&connection, "b", "Bravo", 300, false);

        let page = list_library(
            &connection,
            &ListLibraryArgs {
                sort: Some("oldest".into()),
                ..Default::default()
            },
        )
        .expect("oldest page");
        assert_eq!(
            page.items
                .iter()
                .map(|item| item.title.as_str())
                .collect::<Vec<_>>(),
            vec!["Alpha", "Bravo"]
        );
    }

    #[test]
    fn engine_progress_and_completion_persist_in_order() {
        let connection = migrated();
        let job = sample_job("d1");
        insert_download(&connection, &job, "Alpine escape.mp4").expect("insert");

        let active = mark_download_active(&connection, "d1")
            .expect("mark active")
            .expect("row");
        assert_eq!(active.status, "active");

        update_download_progress(
            &connection,
            "d1",
            0.5,
            Some(7_340_032),
            Some(52),
            Some(248_000_000),
        )
        .expect("progress");

        let queued = list_queue(&connection).expect("queue");
        assert_eq!(queued[0].status, "active");
        assert_eq!(queued[0].progress, 0.5);
        assert_eq!(queued[0].downloaded_bytes, Some(124_000_000));
        assert_eq!(queued[0].total_bytes, Some(248_000_000));

        let completed = complete_download(
            &connection,
            "d1",
            "/Users/test/Downloads/VYDEXIO/Alpine escape.mp4",
            248_000_123,
            Some("mp4"),
        )
        .expect("complete")
        .expect("row");
        assert_eq!(completed.status, "completed");
        assert_eq!(completed.progress, 1.0);
        assert_eq!(
            completed.file_path.as_deref(),
            Some("/Users/test/Downloads/VYDEXIO/Alpine escape.mp4")
        );
        assert!(completed.completed_at.is_some());
    }

    #[test]
    fn terminal_rows_ignore_late_progress() {
        let connection = migrated();
        insert_download(&connection, &sample_job("d1"), "Alpine escape.mp4").expect("insert");
        fail_download(
            &connection,
            "d1",
            ErrorCode::Network,
            "Connection reset",
            true,
        )
        .expect("fail");

        update_download_progress(&connection, "d1", 0.9, None, None, None).expect("late progress");

        let queue = list_queue(&connection).expect("queue");
        assert_eq!(queue[0].status, "failed");
        assert_eq!(queue[0].progress, 0.0);
        assert_eq!(queue[0].error_code, Some(ErrorCode::Network));
        assert!(queue[0].is_resumable);
    }

    #[test]
    fn deleting_a_rejected_job_leaves_no_queue_row() {
        let connection = migrated();
        insert_download(&connection, &sample_job("d1"), "Alpine escape.mp4").expect("insert");
        delete_download(&connection, "d1").expect("delete");
        assert!(list_queue(&connection).expect("queue").is_empty());
        assert!(get_download(&connection, "d1").expect("lookup").is_none());
    }

    #[test]
    fn reconcile_marks_active_rows_interrupted() {
        let connection = migrated();
        insert_download(&connection, &sample_job("d1"), "A.mp4").expect("insert");
        mark_download_active(&connection, "d1").expect("active");
        let mut paused = sample_job("d2");
        paused.id = "d2".into();
        paused.status = "pausing".into();
        insert_download(&connection, &paused, "B.mp4").expect("insert");
        connection
            .execute("UPDATE downloads SET status='pausing' WHERE id='d2'", [])
            .unwrap();

        let interrupted = reconcile_interrupted(&connection).expect("reconcile");
        assert_eq!(interrupted.len(), 2);
        assert!(interrupted.iter().all(|j| j.status == "interrupted"));

        let d1 = get_download(&connection, "d1").unwrap().unwrap();
        assert_eq!(d1.status, "interrupted");
    }

    #[test]
    fn clear_queue_removes_only_requested_scope() {
        let connection = migrated();
        let mut a = sample_job("a");
        a.status = "completed".into();
        a.progress = 1.0;
        let mut b = sample_job("b");
        b.id = "b".into();
        b.status = "failed".into();
        let mut c = sample_job("c");
        c.id = "c".into();
        c.status = "waiting".into();
        insert_download(&connection, &a, "a.mp4").unwrap();
        insert_download(&connection, &b, "b.mp4").unwrap();
        insert_download(&connection, &c, "c.mp4").unwrap();
        connection
            .execute("UPDATE downloads SET status='completed' WHERE id='a'", [])
            .unwrap();
        connection
            .execute("UPDATE downloads SET status='failed' WHERE id='b'", [])
            .unwrap();

        let removed = clear_queue(&connection, "completed").expect("clear");
        assert_eq!(removed, 1);
        let remaining = list_queue(&connection).unwrap();
        assert_eq!(remaining.len(), 2);
        assert!(remaining.iter().all(|j| j.id != "a"));
    }

    #[test]
    fn reset_for_retry_increments_attempt_and_requeues() {
        let connection = migrated();
        let mut job = sample_job("d1");
        job.status = "failed".into();
        insert_download(&connection, &job, "A.mp4").unwrap();
        connection.execute("UPDATE downloads SET status='failed', attempt=2, error_code='E_NETWORK', error_message='boom' WHERE id='d1'", []).unwrap();

        let row = reset_download_for_retry(&connection, "d1", true)
            .unwrap()
            .unwrap();
        assert_eq!(row.status, "waiting");
        assert_eq!(row.attempt, 3);
        assert_eq!(row.error_code, None);
        assert_eq!(row.progress, 0.0);
    }

    #[test]
    fn paused_waiting_job_can_be_resumed_without_restart() {
        let connection = migrated();
        insert_download(&connection, &sample_job("d1"), "A.mp4").unwrap();
        let paused = mark_download_paused(&connection, "d1", true)
            .unwrap()
            .unwrap();
        assert_eq!(paused.status, "paused");
        assert!(paused.is_resumable);

        let resumed = reset_download_for_retry(&connection, "d1", false)
            .unwrap()
            .unwrap();
        assert_eq!(resumed.status, "waiting");
        assert_eq!(resumed.attempt, 1);
    }

    #[test]
    fn history_list_filters_search_and_paginates() {
        let connection = migrated();
        let base = now_ms();
        let rows = vec![
            HistoryEntry {
                id: "h1".into(),
                title: "Alpine escape 100%".into(),
                source_url: "https://example.com/a".into(),
                source_site: Some("example.com".into()),
                media_kind: MediaKind::Video,
                quality_label: Some("1080p".into()),
                container: Some("mp4".into()),
                file_path: Some("/tmp/Alpine.mp4".into()),
                file_size_bytes: Some(100),
                duration_sec: Some(10.0),
                outcome: "completed".into(),
                error_code: None,
                occurred_at: base - 3000,
            },
            HistoryEntry {
                id: "h2".into(),
                title: "Sound file".into(),
                source_url: "https://example.com/b".into(),
                source_site: Some("audio.example.com".into()),
                media_kind: MediaKind::Audio,
                quality_label: Some("mp3".into()),
                container: Some("mp3".into()),
                file_path: Some("/tmp/sound.mp3".into()),
                file_size_bytes: Some(50),
                duration_sec: Some(5.0),
                outcome: "failed".into(),
                error_code: Some(ErrorCode::Network),
                occurred_at: base - 2000,
            },
            HistoryEntry {
                id: "h3".into(),
                title: "Other".into(),
                source_url: "https://example.com/c".into(),
                source_site: Some("example.com".into()),
                media_kind: MediaKind::Video,
                quality_label: None,
                container: Some("mp4".into()),
                file_path: None,
                file_size_bytes: Some(200),
                duration_sec: None,
                outcome: "canceled".into(),
                error_code: None,
                occurred_at: base - 1000,
            },
        ];
        for row in &rows {
            insert_history_entry(&connection, row).unwrap();
        }

        // newest default
        let page = list_history(&connection, &ListHistoryArgs::default()).unwrap();
        assert_eq!(page.total, 3);
        assert_eq!(page.items[0].id, "h3");

        // LIKE escaping: literal % should not match everything
        let page = list_history(
            &connection,
            &ListHistoryArgs {
                query: Some("100%".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(page.total, 1);
        assert_eq!(page.items[0].id, "h1");

        // kind + outcome filters
        let page = list_history(
            &connection,
            &ListHistoryArgs {
                kind: Some("audio".into()),
                outcome: Some("failed".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(page.total, 1);
        assert_eq!(page.items[0].id, "h2");

        // sort largest
        let page = list_history(
            &connection,
            &ListHistoryArgs {
                sort: Some("largest".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(page.items[0].id, "h3");

        // cursor pagination
        let page1 = list_history(
            &connection,
            &ListHistoryArgs {
                limit: Some(1),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(page1.items.len(), 1);
        assert!(page1.next_cursor.is_some());
        let page2 = list_history(
            &connection,
            &ListHistoryArgs {
                limit: Some(1),
                cursor: page1.next_cursor.clone(),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(page2.items[0].id, "h2");

        // remove / clear
        assert!(remove_history_entry(&connection, "h2").unwrap());
        assert!(!remove_history_entry(&connection, "h2").unwrap());
        let removed = clear_history(&connection).unwrap();
        assert_eq!(removed, 2);
        let page = list_history(&connection, &ListHistoryArgs::default()).unwrap();
        assert_eq!(page.total, 0);
    }

    #[test]
    fn library_index_refresh_missing_and_sort() {
        let connection = migrated();
        // seed a completed download
        connection
            .execute(
                "INSERT INTO downloads
                   (id, source_url, title, media_kind, container, output_name, status, progress, attempt, is_resumable, created_at, updated_at, completed_at, file_path, file_size_bytes)
                 VALUES ('d1','https://example.com/v.mp4','Video One','video','mp4','one.mp4','completed',1.0,1,1,100,200,200,'/tmp/does-not-exist-vydexio-one.mp4',2048)",
                [],
            )
            .unwrap();
        index_completed_download(&connection, "d1").unwrap();

        let page = list_library(&connection, &ListLibraryArgs::default()).unwrap();
        assert_eq!(page.total, 1);
        assert_eq!(page.items[0].title, "Video One");
        assert!(!page.items[0].missing);

        let (scanned, missing) = refresh_library(&connection, "/tmp").unwrap();
        assert_eq!(scanned, 1);
        assert_eq!(missing, 1);

        let page = list_library(&connection, &ListLibraryArgs::default()).unwrap();
        assert!(page.items[0].missing);

        // missing excluded from footer stats
        let (count, bytes) = library_footer_stats(&connection).unwrap();
        assert_eq!(count, 0);
        assert_eq!(bytes, 0);

        // remove row
        assert!(remove_library_item(&connection, "lib:d1").unwrap());
        let page = list_library(&connection, &ListLibraryArgs::default()).unwrap();
        assert_eq!(page.total, 0);

        // sort by name
        insert_library(&connection, "b", "Zulu", 100, false);
        insert_library(&connection, "a", "alpha", 200, false);
        let by_name = list_library(
            &connection,
            &ListLibraryArgs {
                sort: Some("name".into()),
                ..Default::default()
            },
        )
        .unwrap();
        assert_eq!(by_name.items[0].title, "alpha");
        assert_eq!(by_name.items[1].title, "Zulu");
    }
}
