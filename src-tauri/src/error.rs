//! Typed error surface shared by every Tauri command.
//!
//! The UI only ever sees `AppError`: a stable code, a user-safe message and a
//! retry flag. Raw driver/IO details stay in `detail` and are never rendered.

use serde::Serialize;

/// Mirrors `ErrorCode` in `docs/architecture/INTEGRATION_CONTRACTS.md` and
/// `src/types/ipc.ts`.
// The full contract surface is declared now so the Rust and TypeScript code
// stay in lockstep; variants are used as commands are implemented.
#[allow(dead_code)]
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
pub enum ErrorCode {
    #[serde(rename = "E_INVALID_URL")]
    InvalidUrl,
    #[serde(rename = "E_UNSUPPORTED_SCHEME")]
    UnsupportedScheme,
    #[serde(rename = "E_BLOCKED_HOST")]
    BlockedHost,
    #[serde(rename = "E_DRM")]
    Drm,
    #[serde(rename = "E_AUTH_REQUIRED")]
    AuthRequired,
    #[serde(rename = "E_GEO_BLOCKED")]
    GeoBlocked,
    #[serde(rename = "E_PAYWALL")]
    Paywall,
    #[serde(rename = "E_NOT_FOUND")]
    NotFound,
    #[serde(rename = "E_NO_FORMATS")]
    NoFormats,
    #[serde(rename = "E_NETWORK")]
    Network,
    #[serde(rename = "E_TIMEOUT")]
    Timeout,
    #[serde(rename = "E_RATE_LIMITED")]
    RateLimited,
    #[serde(rename = "E_PERMISSION")]
    Permission,
    #[serde(rename = "E_PATH_INVALID")]
    PathInvalid,
    #[serde(rename = "E_DISK_FULL")]
    DiskFull,
    #[serde(rename = "E_IO")]
    Io,
    #[serde(rename = "E_FFMPEG")]
    Ffmpeg,
    #[serde(rename = "E_CANCELED")]
    Canceled,
    #[serde(rename = "E_ENGINE_UNAVAILABLE")]
    EngineUnavailable,
    #[serde(rename = "E_ENGINE_CRASH")]
    EngineCrash,
    #[serde(rename = "E_INTERNAL")]
    Internal,
}

impl ErrorCode {
    /// Parses the wire string stored in SQLite back into the enum.
    pub fn from_wire(value: &str) -> Option<Self> {
        Some(match value {
            "E_INVALID_URL" => Self::InvalidUrl,
            "E_UNSUPPORTED_SCHEME" => Self::UnsupportedScheme,
            "E_BLOCKED_HOST" => Self::BlockedHost,
            "E_DRM" => Self::Drm,
            "E_AUTH_REQUIRED" => Self::AuthRequired,
            "E_GEO_BLOCKED" => Self::GeoBlocked,
            "E_PAYWALL" => Self::Paywall,
            "E_NOT_FOUND" => Self::NotFound,
            "E_NO_FORMATS" => Self::NoFormats,
            "E_NETWORK" => Self::Network,
            "E_TIMEOUT" => Self::Timeout,
            "E_RATE_LIMITED" => Self::RateLimited,
            "E_PERMISSION" => Self::Permission,
            "E_PATH_INVALID" => Self::PathInvalid,
            "E_DISK_FULL" => Self::DiskFull,
            "E_IO" => Self::Io,
            "E_FFMPEG" => Self::Ffmpeg,
            "E_CANCELED" => Self::Canceled,
            "E_ENGINE_UNAVAILABLE" => Self::EngineUnavailable,
            "E_ENGINE_CRASH" => Self::EngineCrash,
            "E_INTERNAL" => Self::Internal,
            _ => return None,
        })
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: ErrorCode,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    pub retryable: bool,
}

impl AppError {
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            detail: None,
            retryable: false,
        }
    }

    pub fn with_detail(mut self, detail: impl Into<String>) -> Self {
        // Detail is debug-only and must never leak credentials or full URLs.
        self.detail = Some(redact(&detail.into()));
        self
    }

    pub fn not_found(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::NotFound, message)
    }

    pub fn path_invalid(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::PathInvalid, message)
    }

    pub fn internal(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::Internal, message)
    }

    pub fn invalid_url(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::InvalidUrl, message)
    }

    pub fn unsupported_scheme(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::UnsupportedScheme, message)
    }

    pub fn blocked_host(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::BlockedHost, message)
    }

    pub fn engine_unavailable(message: impl Into<String>) -> Self {
        Self::new(ErrorCode::EngineUnavailable, message)
    }
}

impl std::fmt::Display for AppError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(formatter, "{:?}: {}", self.code, self.message)
    }
}

impl std::error::Error for AppError {}

impl From<rusqlite::Error> for AppError {
    fn from(error: rusqlite::Error) -> Self {
        Self::new(ErrorCode::Io, "The local database could not be read.")
            .with_detail(error.to_string())
    }
}

impl From<std::io::Error> for AppError {
    fn from(error: std::io::Error) -> Self {
        Self::new(ErrorCode::Io, "A filesystem operation failed.").with_detail(error.to_string())
    }
}

impl From<serde_json::Error> for AppError {
    fn from(error: serde_json::Error) -> Self {
        Self::new(ErrorCode::Internal, "Stored data could not be decoded.")
            .with_detail(error.to_string())
    }
}

/// Strips query strings and credentials from anything that might be logged.
fn redact(value: &str) -> String {
    let without_query = value.split('?').next().unwrap_or(value);
    without_query
        .split('@')
        .next_back()
        .unwrap_or(without_query)
        .to_string()
}
