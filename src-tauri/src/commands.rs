//! Typed Tauri commands. Each command is async, takes one `args` object (or no
//! payload at all) and returns `Result<T, AppError>`.

use std::path::{Path, PathBuf};

use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use uuid::Uuid;

use crate::db;
use crate::error::{AppError, ErrorCode};
use crate::models::{
    AddToPlaylistArgs, AnalyzeArgs, AnalyzeResult, AppInfo, BootstrapPayload, ClearTempResult,
    CreatePlaylistArgs, DownloadJob, Entitlement, HistoryEntry, IdArgs, LibraryFooterStats,
    LibraryItem, LibraryRefreshResult, ListHistoryArgs, ListLibraryArgs, MediaKind, Page, PathArgs,
    Playlist, PlaylistItem, RemoveFromPlaylistArgs, RenamePlaylistArgs, ReorderPlaylistItemArgs,
    Settings, StartDownloadArgs, UpdateSettingsArgs,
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
        let _ = db::refresh_library(&connection, &settings.download_folder);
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

    let probe_target = target.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        url_policy::assert_public_resolution(&url)?;
        engine.probe(&probe_target, &request_id)
    })
    .await
    .map_err(|error| {
        AppError::internal("The analysis task stopped unexpectedly.").with_detail(error.to_string())
    })??;

    if let crate::models::AnalyzeResult::Restricted {
        reason,
        source_site,
    } = &result
    {
        let code = match reason {
            crate::models::RestrictReason::Drm => ErrorCode::Drm,
            crate::models::RestrictReason::Auth => ErrorCode::AuthRequired,
            crate::models::RestrictReason::Geo => ErrorCode::GeoBlocked,
            crate::models::RestrictReason::Paywall => ErrorCode::Paywall,
        };
        if let Ok(connection) = state.db.lock() {
            let _ = db::record_restriction(
                &connection,
                &target,
                source_site.as_deref(),
                source_site.as_deref().unwrap_or("Restricted source"),
                "video",
                code,
            );
        }
    }

    Ok(result)
}

/// Creates a `waiting` row, then schedules it. The scheduler respects the
/// configured concurrency limit and starts jobs FIFO.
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
        convert_to: args.convert_to.clone(),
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
    emit_job_updated(&app, &job);
    emit_queue_changed(&app, &state);
    schedule_queue(&app, &state).await?;

    let job = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::get_download(&connection, &job.id)?.unwrap_or(job)
    };
    Ok(job)
}

/// Asks the engine to stop and remove the partial file. The queue row is marked
/// `canceled` even if the engine already reported the same state.
#[tauri::command]
pub async fn cancel_download(
    app: AppHandle,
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

    // Waiting/paused/interrupted rows may not have an engine process.
    if matches!(current.status.as_str(), "active" | "pausing" | "converting") {
        let engine = state.engine.clone();
        let job_id = args.id.clone();
        let _ = tauri::async_runtime::spawn_blocking(move || engine.cancel_download(&job_id, true))
            .await
            .map_err(|error| {
                AppError::internal("The cancellation task stopped unexpectedly.")
                    .with_detail(error.to_string())
            })?;
    }

    let job = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::set_download_status(&connection, &args.id, "canceled", false)?
            .ok_or_else(|| AppError::not_found("That download no longer exists."))?
    };
    // Best-effort cleanup of any staged dir.
    {
        let settings = settings::load(&app).ok();
        if let Some(settings) = settings {
            let root = PathBuf::from(settings.download_folder);
            let work = root.join(format!(".vydexio-{}", args.id));
            let _ = std::fs::remove_dir_all(work);
        }
    };
    emit_job_updated(&app, &job);
    emit_queue_changed(&app, &state);
    let _ = schedule_queue(&app, &state).await;
    Ok(job)
}

fn emit_queue_changed(app: &AppHandle, state: &State<'_, AppState>) {
    let counts = state
        .db
        .lock()
        .ok()
        .and_then(|connection| db::queue_counts(&connection).ok());
    if let Some((active, waiting)) = counts {
        let _ = tauri::Emitter::emit(
            app,
            "queue:changed",
            serde_json::json!({"active": active, "waiting": waiting}),
        );
    }
}

fn emit_job_updated(app: &AppHandle, job: &DownloadJob) {
    let _ = tauri::Emitter::emit(app, "download:updated", job);
}

async fn launch_job(
    app: &AppHandle,
    state: &State<'_, AppState>,
    job: &DownloadJob,
    resume: bool,
) -> Result<DownloadJob, AppError> {
    let settings = settings::load(app)?;
    let output_dir = PathBuf::from(&settings.download_folder);
    std::fs::create_dir_all(&output_dir)?;
    let temp_dir = state.cache_dir.join("tmp");
    std::fs::create_dir_all(&temp_dir)?;

    let output_name = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::get_download_output_name(&connection, &job.id)?.unwrap_or_else(|| {
            format!(
                "{}.{}",
                job.title,
                job.container.clone().unwrap_or_else(|| "mp4".into())
            )
        })
    };

    // Claim before calling the engine so schedulers don't double-start it.
    let claimed = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::mark_download_active(&connection, &job.id)?
    };
    let Some(claimed) = claimed else {
        return Ok(job.clone());
    };
    emit_job_updated(app, &claimed);
    emit_queue_changed(app, state);

    let engine = state.engine.clone();
    let job_id = job.id.clone();
    let url_string = job.source_url.clone();
    let format_id = job.format_id.clone();
    let convert_to = job.convert_to.clone();
    let output_dir_string = output_dir.to_string_lossy().to_string();
    let temp_dir_string = temp_dir.to_string_lossy().to_string();
    let media_kind = job.media_kind.as_str().to_string();
    let url_for_resolution = url_policy::validate(&url_string)?;

    let accepted = tauri::async_runtime::spawn_blocking(move || {
        url_policy::assert_public_resolution(&url_for_resolution)?;
        let params = crate::engine::DownloadParams {
            job_id: &job_id,
            url: &url_string,
            output_dir: output_dir_string,
            temp_dir: temp_dir_string,
            output_name: &output_name,
            format_id: format_id.as_deref(),
            convert_to: convert_to.as_deref(),
            resume,
            media_kind: &media_kind,
        };
        engine.start_download(&params)
    })
    .await
    .map_err(|error| {
        AppError::internal("The download task stopped unexpectedly.").with_detail(error.to_string())
    })?;

    if let Err(error) = accepted {
        let failed = {
            let connection = state
                .db
                .lock()
                .map_err(|_| AppError::internal("The database lock is poisoned."))?;
            db::fail_download(
                &connection,
                &job.id,
                error.code,
                &error.message,
                error.retryable,
            )?
        };
        if let Some(failed) = failed.clone() {
            emit_job_updated(app, &failed);
            let _ = tauri::Emitter::emit(
                app,
                "download:failed",
                serde_json::json!({"id": job.id, "error": error}),
            );
        }
        emit_queue_changed(app, state);
        return failed.ok_or(error);
    }

    Ok(claimed)
}

async fn schedule_queue(app: &AppHandle, state: &State<'_, AppState>) -> Result<(), AppError> {
    let settings = settings::load(app)?;
    let limit = settings.concurrency as u64;
    loop {
        let (active, waiting_count) = {
            let connection = state
                .db
                .lock()
                .map_err(|_| AppError::internal("The database lock is poisoned."))?;
            db::queue_counts(&connection)?
        };
        if waiting_count == 0 || active >= limit {
            emit_queue_changed(app, state);
            return Ok(());
        }
        let slots = limit.saturating_sub(active);
        let waiting = {
            let connection = state
                .db
                .lock()
                .map_err(|_| AppError::internal("The database lock is poisoned."))?;
            db::list_waiting_downloads(&connection, slots)?
        };
        if waiting.is_empty() {
            emit_queue_changed(app, state);
            return Ok(());
        }
        for job in waiting {
            // Heuristic: a waiting row with preserved progress and no error is a
            // resumed/interrupted job that should continue from partial bytes.
            let resume = job.is_resumable && job.progress > 0.0 && job.error_code.is_none();
            let _ = launch_job(app, state, &job, resume).await;
        }
    }
}

#[tauri::command]
pub async fn pause_download(
    app: AppHandle,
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

    match current.status.as_str() {
        "waiting" => {
            let job = {
                let connection = state
                    .db
                    .lock()
                    .map_err(|_| AppError::internal("The database lock is poisoned."))?;
                db::mark_download_paused(&connection, &args.id, true)?
                    .ok_or_else(|| AppError::not_found("That download no longer exists."))?
            };
            emit_job_updated(&app, &job);
            emit_queue_changed(&app, &state);
            Ok(job)
        }
        "active" => {
            {
                let connection = state
                    .db
                    .lock()
                    .map_err(|_| AppError::internal("The database lock is poisoned."))?;
                let _ = db::mark_download_pausing(&connection, &args.id)?;
            }
            let engine = state.engine.clone();
            let job_id = args.id.clone();
            let paused =
                tauri::async_runtime::spawn_blocking(move || engine.pause_download(&job_id))
                    .await
                    .map_err(|error| {
                        AppError::internal("The pause task stopped unexpectedly.")
                            .with_detail(error.to_string())
                    })??;
            // Engine emits job.state paused; but ensure DB reflects paused.
            let job = {
                let connection = state
                    .db
                    .lock()
                    .map_err(|_| AppError::internal("The database lock is poisoned."))?;
                db::mark_download_paused(&connection, &args.id, paused)?
                    .ok_or_else(|| AppError::not_found("That download no longer exists."))?
            };
            emit_job_updated(&app, &job);
            emit_queue_changed(&app, &state);
            let _ = schedule_queue(&app, &state).await;
            Ok(job)
        }
        "pausing" | "paused" => Ok(current),
        _ => Ok(current),
    }
}

#[tauri::command]
pub async fn resume_download(
    app: AppHandle,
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
    if !matches!(current.status.as_str(), "paused" | "interrupted" | "failed") {
        return Ok(current);
    }
    let can_resume = current.is_resumable && current.status != "failed";
    let job = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::reset_download_for_retry(&connection, &args.id, !can_resume)?
            .ok_or_else(|| AppError::not_found("That download no longer exists."))?
    };
    emit_job_updated(&app, &job);
    emit_queue_changed(&app, &state);

    // If resumable, launch directly with resume=true; otherwise scheduler will pick it up.
    if can_resume {
        // Respect concurrency: only launch directly if there is a slot.
        let settings = settings::load(&app)?;
        let active = {
            let connection = state
                .db
                .lock()
                .map_err(|_| AppError::internal("The database lock is poisoned."))?;
            db::count_active_downloads(&connection)?
        };
        if active < settings.concurrency as u64 {
            return launch_job(&app, &state, &job, true).await;
        }
        // No slot; leave as waiting, scheduler/next completion will pick it up.
        return Ok(job);
    }
    schedule_queue(&app, &state).await?;
    let job = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::get_download(&connection, &args.id)?.unwrap_or(job)
    };
    Ok(job)
}

#[tauri::command]
pub async fn retry_download(
    app: AppHandle,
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
    if !matches!(
        current.status.as_str(),
        "failed" | "canceled" | "interrupted" | "completed"
    ) {
        return Ok(current);
    }
    let job = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::reset_download_for_retry(&connection, &args.id, true)?
            .ok_or_else(|| AppError::not_found("That download no longer exists."))?
    };
    emit_job_updated(&app, &job);
    emit_queue_changed(&app, &state);
    schedule_queue(&app, &state).await?;
    let job = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::get_download(&connection, &args.id)?.unwrap_or(job)
    };
    Ok(job)
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearQueueArgs {
    pub scope: String,
}

#[tauri::command]
pub async fn clear_queue(
    app: AppHandle,
    state: State<'_, AppState>,
    args: ClearQueueArgs,
) -> Result<serde_json::Value, AppError> {
    let removed = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::clear_queue(&connection, &args.scope)?
    };
    emit_queue_changed(&app, &state);
    Ok(serde_json::json!({ "removed": removed }))
}

#[tauri::command]
pub async fn remove_download(
    app: AppHandle,
    state: State<'_, AppState>,
    args: IdArgs,
) -> Result<serde_json::Value, AppError> {
    {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        // Only remove terminal rows.
        connection.execute(
            "DELETE FROM downloads WHERE id = ?1 AND status IN ('completed','failed','canceled','interrupted')",
            rusqlite::params![args.id],
        )?;
    }
    emit_queue_changed(&app, &state);
    Ok(serde_json::json!({ "ok": true }))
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
    let _ = tauri::Emitter::emit(&app, "settings:changed", &current);
    Ok(current)
}

#[tauri::command]
pub async fn get_settings(app: AppHandle) -> Result<Settings, AppError> {
    settings::load(&app)
}

#[tauri::command]
pub async fn update_settings(
    app: AppHandle,
    args: UpdateSettingsArgs,
) -> Result<Settings, AppError> {
    let mut current = settings::load(&app)?;
    let patch = args.patch;

    if let Some(theme) = patch.theme {
        current.theme = theme;
    }
    if let Some(concurrency) = patch.concurrency {
        current.concurrency = concurrency.clamp(1, 4);
    }
    if let Some(value) = patch.default_video_quality {
        current.default_video_quality = value;
    }
    if let Some(value) = patch.default_audio_format {
        current.default_audio_format = value;
    }
    if let Some(value) = patch.keep_temp_files {
        current.keep_temp_files = value;
    }
    if let Some(value) = patch.auto_index_library {
        current.auto_index_library = value;
    }
    if let Some(value) = patch.notifications {
        current.notifications = value;
    }
    if let Some(value) = patch.check_updates {
        current.check_updates = value;
    }
    if let Some(folder) = patch.download_folder {
        let trimmed = folder.trim();
        if trimmed.is_empty() {
            return Err(AppError::path_invalid("Choose a download folder."));
        }
        let path = PathBuf::from(trimmed);
        if path.exists() && !path.is_dir() {
            return Err(AppError::path_invalid(
                "The download folder must be a folder, not a file.",
            ));
        }
        std::fs::create_dir_all(&path).map_err(|error| {
            AppError::path_invalid("That folder can't be used. Choose a writable folder.")
                .with_detail(error.to_string())
        })?;
        // Verify writable by probing a temp file.
        let probe = path.join(".vydexio-write-probe");
        std::fs::write(&probe, b"ok").map_err(|error| {
            AppError::path_invalid("That folder is not writable.").with_detail(error.to_string())
        })?;
        let _ = std::fs::remove_file(&probe);
        current.download_folder = path.to_string_lossy().to_string();
    }

    let fallback = current.download_folder.clone();
    let current = current.normalized(fallback);
    settings::save(&app, &current)?;
    let _ = tauri::Emitter::emit(&app, "settings:changed", &current);
    Ok(current)
}

#[tauri::command]
pub async fn clear_temp_files(state: State<'_, AppState>) -> Result<ClearTempResult, AppError> {
    let temp_folder = state.cache_dir.join("tmp");
    if !temp_folder.exists() {
        return Ok(ClearTempResult {
            bytes_freed: 0,
            removed_entries: 0,
        });
    }
    // Safety: only clear inside the app-managed temp folder.
    let canonical = temp_folder
        .canonicalize()
        .unwrap_or_else(|_| temp_folder.clone());
    let cache_canonical = state
        .cache_dir
        .canonicalize()
        .unwrap_or_else(|_| state.cache_dir.clone());
    if !contains(&cache_canonical, &canonical) && canonical != cache_canonical {
        return Err(AppError::path_invalid(
            "Temp folder is not inside the app cache.",
        ));
    }

    let mut freed_bytes: u64 = 0;
    let mut removed_entries: u64 = 0;
    let entries = std::fs::read_dir(&canonical).map_err(|error| {
        AppError::new(
            crate::error::ErrorCode::Io,
            "Could not read the temp folder.",
        )
        .with_detail(error.to_string())
    })?;
    for entry in entries.flatten() {
        let path = entry.path();
        let meta = std::fs::symlink_metadata(&path).ok();
        let size = meta
            .as_ref()
            .map(|m| {
                if m.is_file() {
                    m.len()
                } else {
                    storage::folder_bytes(&path)
                }
            })
            .unwrap_or(0);
        let is_dir = meta.as_ref().is_some_and(|m| m.is_dir());
        let removed = if is_dir {
            std::fs::remove_dir_all(&path).is_ok()
        } else {
            std::fs::remove_file(&path).is_ok()
        };
        if removed {
            freed_bytes = freed_bytes.saturating_add(size);
            removed_entries += 1;
        }
    }
    Ok(ClearTempResult {
        bytes_freed: freed_bytes,
        removed_entries,
    })
}

#[tauri::command]
pub async fn get_app_info(app: AppHandle) -> Result<AppInfo, AppError> {
    Ok(AppInfo {
        version: app.package_info().version.to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    })
}

/// Static local entitlement. No account store, keychain, or billing SDK is
/// involved in the MVP; the shape exists so later licensing work does not
/// rewrite the Account screen.
#[tauri::command]
pub async fn get_entitlement() -> Result<Entitlement, AppError> {
    Ok(Entitlement::default())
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
pub async fn library_refresh(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<LibraryRefreshResult, AppError> {
    let settings = settings::load(&app)?;
    let (scanned, missing) = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::refresh_library(&connection, &settings.download_folder)?
    };
    let _ = tauri::Emitter::emit(
        &app,
        "library:changed",
        serde_json::json!({ "reason": "refresh" }),
    );
    Ok(LibraryRefreshResult { scanned, missing })
}

#[tauri::command]
pub async fn library_stats(state: State<'_, AppState>) -> Result<LibraryFooterStats, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    let (count, total_bytes) = db::library_footer_stats(&connection)?;
    Ok(LibraryFooterStats { count, total_bytes })
}

#[tauri::command]
pub async fn remove_library_item(
    app: AppHandle,
    state: State<'_, AppState>,
    args: IdArgs,
) -> Result<serde_json::Value, AppError> {
    {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::remove_library_item(&connection, &args.id)?;
    }
    let _ = tauri::Emitter::emit(
        &app,
        "library:changed",
        serde_json::json!({ "reason": "remove" }),
    );
    Ok(serde_json::json!({ "ok": true }))
}

#[tauri::command]
pub async fn delete_library_file(
    app: AppHandle,
    state: State<'_, AppState>,
    args: IdArgs,
) -> Result<serde_json::Value, AppError> {
    let settings = settings::load(&app)?;
    let download_root = PathBuf::from(&settings.download_folder);
    let item = {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::get_library_item(&connection, &args.id)?
            .ok_or_else(|| AppError::not_found("That library item no longer exists."))?
    };

    if item.missing {
        return Err(AppError::not_found(
            "That file is already missing from disk.",
        ));
    }

    let path = PathBuf::from(&item.path);
    let canonical = match path.canonicalize() {
        Ok(p) => p,
        Err(_) => {
            let connection = state
                .db
                .lock()
                .map_err(|_| AppError::internal("The database lock is poisoned."))?;
            db::mark_library_missing(&connection, &item.id)?;
            let _ = tauri::Emitter::emit(
                &app,
                "library:changed",
                serde_json::json!({ "reason": "missing" }),
            );
            return Err(AppError::not_found("That file is missing from disk."));
        }
    };

    let root_canonical = download_root
        .canonicalize()
        .unwrap_or_else(|_| download_root.clone());
    if !contains(&root_canonical, &canonical) && canonical != root_canonical {
        return Err(AppError::path_invalid(
            "That path is outside the Vydexio media folder.",
        ));
    }

    trash::delete(&canonical).map_err(|error| {
        AppError::new(ErrorCode::Permission, "Could not move the file to trash.")
            .with_detail(error.to_string())
    })?;

    {
        let connection = state
            .db
            .lock()
            .map_err(|_| AppError::internal("The database lock is poisoned."))?;
        db::remove_library_item(&connection, &args.id)?;
    }
    let _ = tauri::Emitter::emit(
        &app,
        "library:changed",
        serde_json::json!({ "reason": "deleted" }),
    );
    Ok(serde_json::json!({ "ok": true }))
}

#[tauri::command]
pub async fn list_history(
    state: State<'_, AppState>,
    args: ListHistoryArgs,
) -> Result<Page<HistoryEntry>, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::list_history(&connection, &args)
}

#[tauri::command]
pub async fn remove_history_entry(
    state: State<'_, AppState>,
    args: IdArgs,
) -> Result<serde_json::Value, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    let _ = db::remove_history_entry(&connection, &args.id)?;
    Ok(serde_json::json!({ "ok": true }))
}

#[tauri::command]
pub async fn clear_history(state: State<'_, AppState>) -> Result<serde_json::Value, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    let removed = db::clear_history(&connection)?;
    Ok(serde_json::json!({ "removed": removed }))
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

#[tauri::command]
pub async fn list_playlists(state: State<'_, AppState>) -> Result<Vec<Playlist>, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::list_playlists(&connection)
}

#[tauri::command]
pub async fn create_playlist(
    state: State<'_, AppState>,
    args: CreatePlaylistArgs,
) -> Result<Playlist, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::create_playlist(&connection, &args.name, args.kind)
}

#[tauri::command]
pub async fn rename_playlist(
    state: State<'_, AppState>,
    args: RenamePlaylistArgs,
) -> Result<Playlist, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::rename_playlist(&connection, &args.id, &args.name)
}

#[tauri::command]
pub async fn delete_playlist(
    state: State<'_, AppState>,
    args: IdArgs,
) -> Result<serde_json::Value, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    let removed = db::delete_playlist(&connection, &args.id)?;
    if !removed {
        return Err(AppError::new(ErrorCode::NotFound, "Playlist not found.").retryable(false));
    }
    Ok(serde_json::json!({ "ok": true }))
}

#[tauri::command]
pub async fn list_playlist_items(
    state: State<'_, AppState>,
    args: IdArgs,
) -> Result<Vec<PlaylistItem>, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    // ensure playlist exists
    if db::get_playlist(&connection, &args.id)?.is_none() {
        return Err(AppError::new(ErrorCode::NotFound, "Playlist not found.").retryable(false));
    }
    db::list_playlist_items(&connection, &args.id)
}

#[tauri::command]
pub async fn add_to_playlist(
    state: State<'_, AppState>,
    args: AddToPlaylistArgs,
) -> Result<PlaylistItem, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    db::add_to_playlist(&connection, &args.playlist_id, &args.library_item_id)
}

#[tauri::command]
pub async fn remove_from_playlist(
    state: State<'_, AppState>,
    args: RemoveFromPlaylistArgs,
) -> Result<serde_json::Value, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    let removed = db::remove_from_playlist(&connection, &args.playlist_id, &args.item_id)?;
    if !removed {
        return Err(
            AppError::new(ErrorCode::NotFound, "Playlist item not found.").retryable(false),
        );
    }
    Ok(serde_json::json!({ "ok": true }))
}

#[tauri::command]
pub async fn reorder_playlist_item(
    state: State<'_, AppState>,
    args: ReorderPlaylistItemArgs,
) -> Result<serde_json::Value, AppError> {
    let connection = state
        .db
        .lock()
        .map_err(|_| AppError::internal("The database lock is poisoned."))?;
    let ok =
        db::reorder_playlist_item(&connection, &args.playlist_id, &args.item_id, args.position)?;
    if !ok {
        return Err(
            AppError::new(ErrorCode::NotFound, "Playlist item not found.").retryable(false),
        );
    }
    Ok(serde_json::json!({ "ok": true }))
}
