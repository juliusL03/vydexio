//! Rust-side engine supervisor.
//!
//! One engine child serves the whole app. Commands call typed helpers in
//! `client.rs`; `process.rs` owns framing and lifecycle; `notifications.rs`
//! turns engine events into database writes and UI events.

mod client;
mod launch;
mod notifications;
mod process;
mod protocol;

use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde_json::Value;

use crate::error::{AppError, ErrorCode};
use crate::models::EngineStatus;

pub use client::DownloadParams;
pub use launch::LaunchConfig;
use process::{EngineProcess, ExitHandler};
pub use process::{NotificationHandler, cleanup_partials};

/// Bridges engine notifications to SQLite and Tauri events.
pub fn handle_notification(app: &tauri::AppHandle, method: &str, params: &Value) {
    notifications::handle(app, method, params);
}

const STATUS_HANDLER_TIMEOUT: Duration = Duration::from_secs(3);

pub type StatusHandler = Arc<dyn Fn(Option<String>) + Send + Sync>;

pub struct EngineManager {
    launch: LaunchConfig,
    log_path: PathBuf,
    on_notification: NotificationHandler,
    on_status: StatusHandler,
    on_exit: ExitHandler,
    current: Mutex<Option<Arc<EngineProcess>>>,
}

impl EngineManager {
    pub fn new(
        launch: LaunchConfig,
        log_path: PathBuf,
        on_notification: NotificationHandler,
        on_status: StatusHandler,
    ) -> Arc<Self> {
        let on_exit: ExitHandler = {
            let on_status = on_status.clone();
            Arc::new(move || on_status(None))
        };
        Arc::new(Self {
            launch,
            log_path,
            on_notification,
            on_status,
            on_exit,
            current: Mutex::new(None),
        })
    }

    /// Starts the engine once. Safe to call from setup; failures are surfaced to
    /// commands later, never fatal to the shell.
    pub fn warm_up(&self) {
        let _ = self.ensure_ready();
    }

    /// Returns a live engine, spawning or replacing a dead one.
    pub fn ensure_ready(&self) -> Result<Arc<EngineProcess>, AppError> {
        let mut current = self
            .current
            .lock()
            .map_err(|_| AppError::internal("The media engine lock is poisoned."))?;

        if let Some(existing) = current.as_ref()
            && existing.is_alive()
        {
            return Ok(existing.clone());
        }
        *current = None;

        let command = self.launch.resolve()?;
        let token = fresh_token();
        match EngineProcess::spawn(
            &command,
            &token,
            &self.log_path,
            self.on_notification.clone(),
            self.on_exit.clone(),
        ) {
            Ok((process, version)) => {
                *current = Some(process.clone());
                (self.on_status)(Some(version));
                Ok(process)
            }
            Err(error) => {
                (self.on_status)(None);
                Err(error)
            }
        }
    }

    /// Cheap snapshot for bootstrap. Never spawns.
    pub fn status(&self) -> EngineStatus {
        let alive = self
            .current
            .lock()
            .ok()
            .and_then(|current| current.as_ref().map(|process| process.is_alive()))
            .unwrap_or(false);
        if alive {
            EngineStatus::Ready
        } else {
            EngineStatus::Unavailable
        }
    }

    pub fn call(&self, method: &str, params: Value, timeout: Duration) -> Result<Value, AppError> {
        let process = self.ensure_ready()?;
        process.call(method, params, timeout)
    }

    pub fn shutdown(&self) {
        let process = self
            .current
            .lock()
            .ok()
            .and_then(|mut current| current.take());
        if let Some(process) = process {
            process.shutdown(STATUS_HANDLER_TIMEOUT);
        }
    }
}

/// 32 random bytes as hex. Two v4 UUIDs provide 244 bits of entropy without a
/// separate RNG dependency.
fn fresh_token() -> String {
    let first = uuid::Uuid::new_v4().simple().to_string();
    let second = uuid::Uuid::new_v4().simple().to_string();
    format!("{first}{second}")
}

pub fn internal(message: &str) -> AppError {
    AppError::new(ErrorCode::Internal, message)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tokens_are_long_hex_strings() {
        let token = fresh_token();
        assert_eq!(token.len(), 64);
        assert!(token.chars().all(|c| c.is_ascii_hexdigit()));
        assert_ne!(token, fresh_token());
    }
}
