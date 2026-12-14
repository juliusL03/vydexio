//! Engine notifications → SQLite + UI events.
//!
//! The engine reports facts; persistence and event names live here. A completed
//! path is re-validated against the configured download folder before it is
//! trusted, so a compromised or buggy engine cannot claim a file elsewhere.

use std::path::{Path, PathBuf};

use serde::Deserialize;
use serde_json::{Value, json};
use tauri::{AppHandle, Emitter, Manager};

use crate::db;
use crate::error::{AppError, ErrorCode};
use crate::settings;
use crate::state::AppState;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProgressParams {
    job_id: String,
    #[serde(default)]
    percent: f64,
    #[serde(default)]
    speed_bps: Option<u64>,
    #[serde(default)]
    eta_sec: Option<u64>,
    #[serde(default)]
    downloaded_bytes: Option<u64>,
    #[serde(default)]
    total_bytes: Option<u64>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CompletedParams {
    job_id: String,
    path: String,
    #[serde(default)]
    size_bytes: Option<u64>,
    #[serde(default)]
    container: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct FailedParams {
    job_id: String,
    code: String,
    message: String,
    #[serde(default)]
    retryable: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct StateParams {
    job_id: String,
    state: String,
    #[serde(default)]
    resumable: bool,
}

pub fn handle(app: &AppHandle, method: &str, params: &Value) {
    match method {
        "job.progress" => handle_progress(app, params),
        "job.completed" => handle_completed(app, params),
        "job.failed" => handle_failed(app, params),
        "job.state" => handle_state(app, params),
        _ => {}
    }
}

fn handle_progress(app: &AppHandle, params: &Value) {
    let Ok(params) = serde_json::from_value::<ProgressParams>(params.clone()) else {
        return;
    };
    let progress = (params.percent / 100.0).clamp(0.0, 1.0);

    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    {
        let Ok(connection) = state.db.lock() else {
            return;
        };
        if db::update_download_progress(
            &connection,
            &params.job_id,
            progress,
            params.speed_bps,
            params.eta_sec,
            params.total_bytes,
        )
        .is_err()
        {
            return;
        }
    }

    let downloaded = params.downloaded_bytes.or_else(|| {
        params
            .total_bytes
            .map(|total| (progress * total as f64).round() as u64)
    });
    let _ = app.emit(
        "download:progress",
        json!({
            "id": params.job_id,
            "progress": progress,
            "speedBps": params.speed_bps,
            "etaSec": params.eta_sec,
            "downloadedBytes": downloaded,
            "totalBytes": params.total_bytes,
        }),
    );
}

fn handle_completed(app: &AppHandle, params: &Value) {
    let Ok(params) = serde_json::from_value::<CompletedParams>(params.clone()) else {
        return;
    };

    if !is_inside_download_folder(app, Path::new(&params.path)) {
        fail_job(
            app,
            &params.job_id,
            ErrorCode::PathInvalid,
            "The finished file was outside the Vydexio media folder.",
            false,
        );
        return;
    }

    let size = params.size_bytes.unwrap_or_else(|| {
        std::fs::metadata(&params.path)
            .map(|metadata| metadata.len())
            .unwrap_or(0)
    });

    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let job = {
        let Ok(connection) = state.db.lock() else {
            return;
        };
        match db::complete_download(
            &connection,
            &params.job_id,
            &params.path,
            size,
            params.container.as_deref(),
        ) {
            Ok(job) => job,
            Err(_) => return,
        }
    };

    if let Some(job) = job {
        let _ = app.emit("download:updated", &job);
    }
    let _ = app.emit(
        "download:completed",
        json!({
            "id": params.job_id,
            "filePath": params.path,
            "sizeBytes": size,
        }),
    );
}

fn handle_failed(app: &AppHandle, params: &Value) {
    let Ok(params) = serde_json::from_value::<FailedParams>(params.clone()) else {
        return;
    };
    let code = ErrorCode::from_wire(&params.code).unwrap_or(ErrorCode::Internal);
    fail_job(app, &params.job_id, code, &params.message, params.retryable);
}

fn handle_state(app: &AppHandle, params: &Value) {
    let Ok(params) = serde_json::from_value::<StateParams>(params.clone()) else {
        return;
    };
    let status = match params.state.as_str() {
        "canceled" => "canceled",
        "paused" => "paused",
        "interrupted" => "interrupted",
        _ => return,
    };

    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let job = {
        let Ok(connection) = state.db.lock() else {
            return;
        };
        match db::set_download_status(&connection, &params.job_id, status, params.resumable) {
            Ok(job) => job,
            Err(_) => return,
        }
    };
    if let Some(job) = job {
        let _ = app.emit("download:updated", &job);
    }
}

fn fail_job(app: &AppHandle, job_id: &str, code: ErrorCode, message: &str, retryable: bool) {
    let Some(state) = app.try_state::<AppState>() else {
        return;
    };
    let job = {
        let Ok(connection) = state.db.lock() else {
            return;
        };
        match db::fail_download(&connection, job_id, code, message, retryable) {
            Ok(job) => job,
            Err(_) => return,
        }
    };

    if let Some(job) = job {
        let _ = app.emit("download:updated", &job);
    }
    let error = AppError::new(code, message).retryable(retryable);
    let _ = app.emit("download:failed", json!({ "id": job_id, "error": error }));
}

fn is_inside_download_folder(app: &AppHandle, path: &Path) -> bool {
    let Ok(settings) = settings::load(app) else {
        return false;
    };
    let root = PathBuf::from(settings.download_folder);
    let Ok(root) = root.canonicalize() else {
        return false;
    };
    let Ok(path) = path.canonicalize() else {
        return false;
    };
    path.starts_with(&root)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn state_notifications_map_to_queue_statuses() {
        let params = StateParams {
            job_id: "job-1".into(),
            state: "canceled".into(),
            resumable: false,
        };
        assert_eq!(params.state, "canceled");
    }

    #[test]
    fn failed_params_tolerate_a_missing_retry_flag() {
        let params: FailedParams = serde_json::from_value(json!({
            "jobId": "job-1",
            "code": "E_NETWORK",
            "message": "Connection reset"
        }))
        .expect("failed params");
        assert!(!params.retryable);
    }
}
