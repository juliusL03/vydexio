//! Wire types for the engine's NDJSON JSON-RPC 2.0 protocol.
//!
//! The engine's `error.data` carries a stable `ErrorCode` string plus a safe
//! message, so the UI never has to parse yt-dlp output. Frames are one JSON
//! object per line; all logging travels on stderr.

use serde::Deserialize;
use serde_json::Value;

use crate::error::{AppError, ErrorCode};

pub const PROTOCOL_VERSION: u32 = 1;

#[derive(Clone, Debug, Deserialize)]
pub struct Frame {
    #[serde(default)]
    pub id: Option<String>,
    #[serde(default)]
    pub method: Option<String>,
    #[serde(default)]
    pub params: Option<Value>,
    #[serde(default)]
    pub result: Option<Value>,
    #[serde(default)]
    pub error: Option<ErrorObject>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct ErrorObject {
    #[serde(default)]
    pub message: String,
    #[serde(default)]
    pub data: Option<ErrorData>,
}

#[derive(Clone, Debug, Deserialize)]
pub struct ErrorData {
    #[serde(default)]
    pub code: String,
    #[serde(default)]
    pub message: String,
    #[serde(default)]
    pub retryable: bool,
    #[serde(default)]
    pub detail: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Ready {
    pub engine_version: String,
}

impl Frame {
    pub fn parse(line: &str) -> Result<Self, AppError> {
        serde_json::from_str(line).map_err(|error| {
            transport_error("The media engine sent an unreadable frame.")
                .with_detail(error.to_string())
        })
    }
}

/// Validates the first frame: method `ready`, echoed token, protocol 1.
pub fn parse_ready(frame: &Frame, expected_token: &str) -> Result<Ready, AppError> {
    if frame.method.as_deref() != Some("ready") {
        return Err(transport_error(
            "The media engine did not start with a handshake.",
        ));
    }
    let params = frame
        .params
        .as_ref()
        .ok_or_else(|| transport_error("The media engine handshake was empty."))?;

    let token = params.get("token").and_then(Value::as_str).unwrap_or("");
    if token != expected_token {
        return Err(transport_error(
            "The media engine failed its identity check.",
        ));
    }

    let protocol = params.get("protocol").and_then(Value::as_u64).unwrap_or(0);
    if protocol != u64::from(PROTOCOL_VERSION) {
        return Err(transport_error(&format!(
            "The media engine speaks protocol {protocol}, but {PROTOCOL_VERSION} is required."
        )));
    }

    let engine_version = params
        .get("engineVersion")
        .and_then(Value::as_str)
        .unwrap_or("unknown")
        .to_string();

    Ok(Ready { engine_version })
}

impl ErrorObject {
    /// Maps a JSON-RPC error to the typed command surface.
    pub fn into_app_error(self) -> AppError {
        let fallback_message = if self.message.is_empty() {
            "The media engine reported a problem."
        } else {
            self.message.as_str()
        };

        let Some(data) = self.data else {
            return AppError::new(ErrorCode::Internal, fallback_message).retryable(true);
        };

        let code = ErrorCode::from_wire(&data.code).unwrap_or(ErrorCode::Internal);
        let message = if data.message.is_empty() {
            fallback_message
        } else {
            data.message.as_str()
        };
        let mut error = AppError::new(code, message).retryable(data.retryable);
        if let Some(detail) = data.detail {
            error = error.with_detail(detail);
        }
        error
    }
}

pub fn transport_error(message: &str) -> AppError {
    AppError::new(ErrorCode::EngineCrash, message).retryable(true)
}

pub fn timeout_error(message: &str) -> AppError {
    AppError::new(ErrorCode::Timeout, message).retryable(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ready_frame(token: &str, protocol: u64) -> Frame {
        Frame::parse(
            &serde_json::json!({
                "jsonrpc": "2.0",
                "method": "ready",
                "params": {
                    "token": token,
                    "engineVersion": "0.1.0",
                    "protocol": protocol,
                }
            })
            .to_string(),
        )
        .expect("valid frame")
    }

    #[test]
    fn accepts_the_matching_handshake() {
        let ready = parse_ready(&ready_frame("abc", 1), "abc").expect("ready");
        assert_eq!(ready.engine_version, "0.1.0");
    }

    #[test]
    fn rejects_a_token_or_protocol_mismatch() {
        let token = parse_ready(&ready_frame("other", 1), "abc").expect_err("token mismatch");
        assert_eq!(token.code, ErrorCode::EngineCrash);

        let protocol = parse_ready(&ready_frame("abc", 2), "abc").expect_err("protocol mismatch");
        assert_eq!(protocol.code, ErrorCode::EngineCrash);
    }

    #[test]
    fn rejects_a_missing_handshake() {
        let frame = Frame::parse(r#"{"jsonrpc":"2.0","method":"job.progress","params":{}}"#)
            .expect("valid frame");
        assert_eq!(
            parse_ready(&frame, "abc").expect_err("not ready").code,
            ErrorCode::EngineCrash
        );
    }

    #[test]
    fn maps_engine_error_data_to_the_typed_surface() {
        let frame = Frame::parse(
            r#"{
                "jsonrpc":"2.0",
                "id":"1",
                "error":{
                    "code":-32603,
                    "message":"raw",
                    "data":{
                        "code":"E_DRM",
                        "message":"This source restricts downloads with DRM.",
                        "retryable":false
                    }
                }
            }"#,
        )
        .expect("valid frame");

        let error = frame.error.expect("error object").into_app_error();
        assert_eq!(error.code, ErrorCode::Drm);
        assert!(!error.retryable);
        assert_eq!(error.message, "This source restricts downloads with DRM.");
    }

    #[test]
    fn unknown_wire_codes_fall_back_to_internal() {
        let error = ErrorObject {
            message: "raw".into(),
            data: Some(ErrorData {
                code: "E_FUTURE".into(),
                message: "Something new.".into(),
                retryable: true,
                detail: None,
            }),
        }
        .into_app_error();
        assert_eq!(error.code, ErrorCode::Internal);
        assert!(error.retryable);
    }

    #[test]
    fn detail_is_redacted_before_it_reaches_the_ui() {
        let error = ErrorObject {
            message: "raw".into(),
            data: Some(ErrorData {
                code: "E_NETWORK".into(),
                message: "Could not connect.".into(),
                retryable: true,
                detail: Some("https://user:secret@example.com/a?token=1".into()),
            }),
        }
        .into_app_error();
        assert_eq!(error.detail.as_deref(), Some("example.com/a"));
    }
}
