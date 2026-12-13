//! Typed Tauri commands. Each command is async, takes one `args` object (or no
//! payload at all) and returns `Result<T, AppError>`.

use std::path::{Path, PathBuf};

use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::db;
use crate::error::{AppError, ErrorCode};
use crate::models::{
    BootstrapPayload, EngineStatus, Entitlement, LibraryItem, ListLibraryArgs, Page, PathArgs,
};
use crate::settings;
use crate::state::AppState;
use crate::storage;

/// Until the Python engine lands in Sprint 8, debug builds advertise a working
/// engine so the Overview is usable; release builds truthfully report it as
/// unavailable. The UI handles both branches. Documented deviation.
fn engine_status() -> EngineStatus {
    if cfg!(debug_assertions) {
        EngineStatus::Ready
    } else {
        EngineStatus::Unavailable
    }
}

#[tauri::command]
pub async fn app_bootstrap(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<BootstrapPayload, AppError> {
    let settings = settings::load(&app)?;
    let download_folder = PathBuf::from(&settings.download_folder);
    // Best effort: a read-only folder should not prevent the shell from loading.
    let _ = std::fs::create_dir_all(&download_folder);
    let temp_folder = state.cache_dir.join("tmp");

    let (storage, stats, first_run) = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        (
            storage::collect(&connection, &download_folder, &temp_folder, &state.data_dir)?,
            db::download_stats(&connection)?,
            db::first_run(&connection)?,
        )
    };

    Ok(BootstrapPayload {
        app_version: app.package_info().version.to_string(),
        engine: engine_status(),
        settings,
        entitlement: Entitlement::default(),
        // Queue rows arrive with `start_download` in Sprint 7.
        queue: Vec::new(),
        storage,
        stats,
        first_run,
    })
}

#[tauri::command]
pub async fn list_library(
    state: State<'_, AppState>,
    args: ListLibraryArgs,
) -> Result<Page<LibraryItem>, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::list_library(&connection, &args)
}

#[tauri::command]
pub async fn open_file(
    app: AppHandle,
    state: State<'_, AppState>,
    args: PathArgs,
) -> Result<serde_json::Value, AppError> {
    let path = resolve_allowed(&app, &state, &args.path)?;
    if !path.is_file() {
        return Err(AppError::not_found("That file is missing on disk."));
    }
    app.opener()
        .open_path(path.to_string_lossy().to_string(), None::<&str>)
        .map_err(|error| {
            AppError::new(ErrorCode::Permission, "The file could not be opened.")
                .with_detail(error.to_string())
        })?;
    Ok(serde_json::json!({ "ok": true }))
}

#[tauri::command]
pub async fn reveal_in_folder(
    app: AppHandle,
    state: State<'_, AppState>,
    args: PathArgs,
) -> Result<serde_json::Value, AppError> {
    let path = resolve_allowed(&app, &state, &args.path)?;
    let result = if path.is_dir() {
        app.opener()
            .open_path(path.to_string_lossy().to_string(), None::<&str>)
    } else {
        app.opener().reveal_item_in_dir(&path)
    };
    result.map_err(|error| {
        AppError::new(ErrorCode::Permission, "The folder could not be opened.")
            .with_detail(error.to_string())
    })?;
    Ok(serde_json::json!({ "ok": true }))
}

/// A path is allowed when it is inside the configured download folder or is an
/// indexed library row. Everything else is rejected — no arbitrary filesystem
/// access from the webview.
fn resolve_allowed(
    app: &AppHandle,
    state: &State<'_, AppState>,
    raw: &str,
) -> Result<PathBuf, AppError> {
    let requested = PathBuf::from(raw);
    let canonical = requested
        .canonicalize()
        .map_err(|_| AppError::not_found("That item is missing on disk."))?;

    let settings = settings::load(app)?;
    let root = PathBuf::from(&settings.download_folder);
    if let Ok(root_canonical) = root.canonicalize()
        && (canonical == root_canonical || contains(&root_canonical, &canonical))
    {
        return Ok(canonical);
    }

    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    if db::path_in_library(&connection, &requested.to_string_lossy())?
        || db::path_in_library(&connection, &canonical.to_string_lossy())?
    {
        return Ok(canonical);
    }

    Err(AppError::path_invalid(
        "That path is outside the Vydexio media folder.",
    ))
}

fn contains(root: &Path, candidate: &Path) -> bool {
    candidate
        .strip_prefix(root)
        .is_ok_and(|relative| !relative.as_os_str().is_empty())
}
