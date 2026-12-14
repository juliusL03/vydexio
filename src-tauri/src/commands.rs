//! Typed Tauri commands. Each command is async, takes one `args` object (or no
//! payload at all) and returns `Result<T, AppError>`.

use std::path::{Path, PathBuf};

use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use uuid::Uuid;

use crate::db;
use crate::engine::DownloadParams;
use crate::error::{AppError, ErrorCode};
use crate::models::{
    AnalyzeArgs, AnalyzeResult, BootstrapPayload, DownloadJob, Entitlement, IdArgs, LibraryItem,
    ListLibraryArgs, MediaKind, Page, PathArgs, Settings, StartDownloadArgs,
};
use crate::settings;
use crate::state::AppState;
use crate::storage;
use crate::url_policy;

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

    let (storage, stats, first_run, queue) = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        (
            storage::collect(&connection, &download_folder, &temp_folder, &state.data_dir)?,
            db::download_stats(&connection)?,
            db::first_run(&connection)?,
            db::list_queue(&connection)?,
        )
    };

    Ok(BootstrapPayload {
        app_version: app.package_info().version.to_string(),
        engine: state.engine.status(),
        settings,
        entitlement: Entitlement::default(),
        queue,
        storage,
        stats,
        first_run,
    })
}

/// Probes the source through the Python engine. The result union mirrors the
/// renderer's `AnalyzeResult`, so refusals are data, not thrown errors.
#[tauri::command]
pub async fn analyze_url(
    state: State<'_, AppState>,
    args: AnalyzeArgs,
) -> Result<AnalyzeResult, AppError> {
    let url = url_policy::validate(&args.url)?;
    let engine = state.engine.clone();
    let target = url.to_string();
    let request_id = Uuid::new_v4().to_string();

    tauri::async_runtime::spawn_blocking(move || {
        url_policy::assert_public_resolution(&url)?;
        engine.probe(&target, &request_id)
    })
    .await
    .map_err(|error| {
        AppError::internal("The analysis task stopped unexpectedly.").with_detail(error.to_string())
    })?
}

/// Creates a `waiting` row, asks the engine to start, and flips the row to
/// `active` only after the engine accepts. A rejected request leaves no phantom
/// queue entry.
#[tauri::command]
pub async fn start_download(
    app: AppHandle,
    state: State<'_, AppState>,
    args: StartDownloadArgs,
) -> Result<DownloadJob, AppError> {
    let url = url_policy::validate(&args.url)?;
    if !matches!(args.media_kind, MediaKind::Video | MediaKind::Audio) {
        return Err(AppError::invalid_url(
            "Only video and audio downloads are supported.",
        ));
    }

    let settings = settings::load(&app)?;
    let output_dir = PathBuf::from(&settings.download_folder);
    std::fs::create_dir_all(&output_dir)?;
    let temp_dir = state.cache_dir.join("tmp");
    std::fs::create_dir_all(&temp_dir)?;

    let fallback_extension = match args.media_kind {
        MediaKind::Audio => "m4a",
        _ => "mp4",
    };
    let requested_name = args
        .output_name
        .as_deref()
        .map(str::trim)
        .filter(|name| !name.is_empty());
    let output_name = match requested_name {
        Some(name) => {
            let extension = url_policy::extension_of(name)
                .or_else(|| url_policy::extension_of(url.path()))
                .or_else(|| args.convert_to.clone())
                .unwrap_or_else(|| fallback_extension.to_string());
            url_policy::output_name(&url_policy::title_from_output_name(name), &extension)
        }
        None => {
            let extension = url_policy::extension_of(url.path())
                .or_else(|| args.convert_to.clone())
                .unwrap_or_else(|| fallback_extension.to_string());
            url_policy::output_name(&url_policy::title_from_url(&url), &extension)
        }
    };

    let title = url_policy::title_from_output_name(&output_name);
    let container = url_policy::extension_of(&output_name).or_else(|| args.convert_to.clone());
    let source_site = url_policy::host_label(&url);
    let job = DownloadJob {
        id: Uuid::new_v4().to_string(),
        title,
        source_url: url.to_string(),
        source_site: if source_site.is_empty() {
            None
        } else {
            Some(source_site)
        },
        media_kind: args.media_kind,
        format_id: args.format_id.clone(),
        quality_label: None,
        container,
        status: "waiting".into(),
        progress: 0.0,
        speed_bps: None,
        eta_sec: None,
        downloaded_bytes: None,
        total_bytes: None,
        file_path: None,
        error_code: None,
        error_message: None,
        attempt: 1,
        is_resumable: true,
        created_at: db::now_ms(),
        completed_at: None,
    };

    {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::insert_download(&connection, &job, &output_name)?;
    }

    let engine = state.engine.clone();
    let job_id = job.id.clone();
    let url_for_resolution = url.clone();
    let url_string = url.to_string();
    let format_id = args.format_id.clone();
    let convert_to = args.convert_to.clone();
    let output_dir_string = output_dir.to_string_lossy().to_string();
    let temp_dir_string = temp_dir.to_string_lossy().to_string();
    let output_name_for_engine = output_name.clone();
    let media_kind = args.media_kind.as_str();

    let accepted = tauri::async_runtime::spawn_blocking(move || {
        url_policy::assert_public_resolution(&url_for_resolution)?;
        let params = DownloadParams {
            job_id: &job_id,
            url: &url_string,
            output_dir: output_dir_string,
            temp_dir: temp_dir_string,
            output_name: &output_name_for_engine,
            format_id: format_id.as_deref(),
            convert_to: convert_to.as_deref(),
            resume: false,
            media_kind,
        };
        engine.start_download(&params)
    })
    .await
    .map_err(|error| {
        AppError::internal("The download task stopped unexpectedly.").with_detail(error.to_string())
    })?;

    if let Err(error) = accepted {
        let _ = {
            let connection = state
                .db
                .lock()
                .map_err(|_| AppError::internal("The database lock is poisoned."))?;
            db::delete_download(&connection, &job.id)
        };
        return Err(error);
    }

    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    Ok(db::mark_download_active(&connection, &job.id)?.unwrap_or(job))
}

/// Asks the engine to stop and remove the partial file. The queue row is marked
/// `canceled` even if the engine already reported the same state.
#[tauri::command]
pub async fn cancel_download(
    state: State<'_, AppState>,
    args: IdArgs,
) -> Result<DownloadJob, AppError> {
    let current = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::get_download(&connection, &args.id)?
            .ok_or_else(|| AppError::not_found("That download no longer exists."))?
    };

    if matches!(current.status.as_str(), "completed" | "failed" | "canceled") {
        return Ok(current);
    }

    let engine = state.engine.clone();
    let job_id = args.id.clone();
    tauri::async_runtime::spawn_blocking(move || engine.cancel_download(&job_id, true))
        .await
        .map_err(|error| {
            AppError::internal("The cancellation task stopped unexpectedly.")
                .with_detail(error.to_string())
        })??;

    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::set_download_status(&connection, &args.id, "canceled", false)?
        .ok_or_else(|| AppError::not_found("That download no longer exists."))
}

#[tauri::command]
pub async fn list_queue(state: State<'_, AppState>) -> Result<Vec<DownloadJob>, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::list_queue(&connection)
}

/// Opens the native folder picker and persists the selection. Cancelling the
/// picker returns the current settings unchanged.
#[tauri::command]
pub async fn choose_download_folder(app: AppHandle) -> Result<Settings, AppError> {
    let Some(picked) = app.dialog().file().blocking_pick_folder() else {
        return settings::load(&app);
    };
    let folder = picked.into_path().map_err(|error| {
        AppError::path_invalid("That folder could not be used.").with_detail(error.to_string())
    })?;
    std::fs::create_dir_all(&folder)?;

    let mut current = settings::load(&app)?;
    current.download_folder = folder.to_string_lossy().to_string();
    let fallback = current.download_folder.clone();
    let current = current.normalized(fallback);
    settings::save(&app, &current)?;
    Ok(current)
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
