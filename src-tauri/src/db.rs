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
use crate::models::{DownloadJob, DownloadStats, LibraryItem, ListLibraryArgs, MediaKind, Page};

const MIGRATIONS: &[M<'static>] = &[M::up(include_str!("db/migrations/0001_init.sql"))];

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
           container, output_name, status, progress, total_bytes, attempt, is_resumable,
           created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15)",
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

fn row_to_download(row: &Row<'_>) -> rusqlite::Result<DownloadJob> {
    let media_kind: String = row.get("media_kind")?;
    let error_code: Option<String> = row.get("error_code")?;
    Ok(DownloadJob {
        id: row.get("id")?,
        title: row.get("title")?,
        source_url: row.get("source_url")?,
        source_site: row.get("source_site")?,
        media_kind: MediaKind::from_db(&media_kind),
        format_id: row.get("format_id")?,
        quality_label: row.get("quality_label")?,
        container: row.get("container")?,
        status: row.get("status")?,
        progress: row.get("progress")?,
        speed_bps: row
            .get::<_, Option<i64>>("speed_bps")?
            .map(|value| value.max(0) as u64),
        eta_sec: row
            .get::<_, Option<i64>>("eta_sec")?
            .map(|value| value.max(0) as u64),
        downloaded_bytes: None,
        total_bytes: row
            .get::<_, Option<i64>>("total_bytes")?
            .map(|value| value.max(0) as u64),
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
    let mut statement = connection.prepare(
        "SELECT id, source_url, source_site, title, media_kind, format_id, quality_label,
                container, status, progress, speed_bps, eta_sec, total_bytes, file_path,
                error_code, error_message, attempt, is_resumable, created_at, completed_at
         FROM downloads
         ORDER BY created_at DESC, id DESC",
    )?;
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

/// Newest-first (default) or oldest-first cursor page. `limit + 1` rows are
/// fetched so the presence of another page is known without a second query.
pub fn list_library(
    connection: &Connection,
    args: &ListLibraryArgs,
) -> Result<Page<LibraryItem>, AppError> {
    let limit = args.limit.unwrap_or(50).clamp(1, 100) as usize;
    let ascending = args.sort.as_deref() == Some("oldest");
    let (filter, filter_values) = filter_clause(args);

    let total: i64 = connection.query_row(
        &format!("SELECT COUNT(*) FROM library_items {filter}"),
        params_from_iter(filter_values.iter()),
        |row| row.get(0),
    )?;

    let mut page_values = filter_values;
    let mut cursor_clause = String::new();
    if let Some((added_at, id)) = args.cursor.as_deref().and_then(parse_cursor) {
        cursor_clause = format!(
            "{} (added_at, id) {} (?, ?)",
            if filter.is_empty() { "WHERE" } else { "AND" },
            if ascending { ">" } else { "<" }
        );
        page_values.push(Value::Integer(added_at));
        page_values.push(Value::Text(id));
    }
    page_values.push(Value::Integer((limit + 1) as i64));

    let direction = if ascending { "ASC" } else { "DESC" };
    let sql = format!(
        "SELECT id, path, title, media_kind, container, size_bytes, duration_sec,
                width, height, thumbnail_path, added_at, missing_at
         FROM library_items
         {filter} {cursor_clause}
         ORDER BY added_at {direction}, id {direction}
         LIMIT ?"
    );

    let mut statement = connection.prepare(&sql)?;
    let rows = statement.query_map(params_from_iter(page_values.iter()), row_to_library)?;
    let mut items: Vec<LibraryItem> = rows.collect::<rusqlite::Result<_>>()?;

    let next_cursor = if items.len() > limit {
        items.truncate(limit);
        items
            .last()
            .map(|item| format!("{}:{}", item.added_at, item.id))
    } else {
        None
    };

    Ok(Page {
        items,
        next_cursor,
        total: total.max(0) as u64,
    })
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
}
