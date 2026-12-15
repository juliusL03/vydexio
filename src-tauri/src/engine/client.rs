//! Typed engine calls used by Tauri commands.

use std::time::Duration;

use serde::Serialize;
use serde_json::{Value, json};

use super::EngineManager;
use super::internal;
use crate::error::AppError;
use crate::models::AnalyzeResult;

pub const PROBE_TIMEOUT: Duration = Duration::from_secs(120);
pub const CONTROL_TIMEOUT: Duration = Duration::from_secs(30);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadParams<'a> {
    pub job_id: &'a str,
    pub url: &'a str,
    pub output_dir: String,
    pub temp_dir: String,
    pub output_name: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub format_id: Option<&'a str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub convert_to: Option<&'a str>,
    pub resume: bool,
    pub media_kind: &'a str,
}

impl EngineManager {
    pub fn probe(&self, url: &str, request_id: &str) -> Result<AnalyzeResult, AppError> {
        let value = self.call(
            "probe",
            json!({ "url": url, "requestId": request_id }),
            PROBE_TIMEOUT,
        )?;
        serde_json::from_value(value).map_err(|error| {
            internal("The media engine returned unreadable media information.")
                .with_detail(error.to_string())
        })
    }

    pub fn start_download(&self, params: &DownloadParams<'_>) -> Result<(), AppError> {
        let value = self.call("download", serde_json::to_value(params)?, CONTROL_TIMEOUT)?;
        if accepted(&value) {
            Ok(())
        } else {
            Err(internal(
                "The media engine did not accept the download request.",
            ))
        }
    }

    pub fn cancel_download(&self, job_id: &str, delete_partial: bool) -> Result<(), AppError> {
        let value = self.call(
            "cancel",
            json!({ "jobId": job_id, "deletePartial": delete_partial }),
            CONTROL_TIMEOUT,
        )?;
        let canceled = value
            .get("canceled")
            .and_then(Value::as_bool)
            .unwrap_or(false);
        if canceled {
            Ok(())
        } else {
            Err(internal(
                "The media engine did not confirm the cancellation.",
            ))
        }
    }

    pub fn pause_download(&self, job_id: &str) -> Result<bool, AppError> {
        let value = self.call("pause", json!({ "jobId": job_id }), CONTROL_TIMEOUT)?;
        Ok(value
            .get("paused")
            .and_then(Value::as_bool)
            .unwrap_or(false))
    }
}

fn accepted(value: &Value) -> bool {
    value.get("accepted").and_then(Value::as_bool) == Some(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn download_params_serialise_to_the_documented_contract() {
        let params = DownloadParams {
            job_id: "job-1",
            url: "https://media.example.org/a.mp4",
            output_dir: "/tmp/out".into(),
            temp_dir: "/tmp/tmp".into(),
            output_name: "A.mp4",
            format_id: Some("v-1080"),
            convert_to: None,
            resume: false,
            media_kind: "video",
        };
        let value = serde_json::to_value(&params).expect("serialise");
        assert_eq!(value["jobId"], "job-1");
        assert_eq!(value["formatId"], "v-1080");
        assert!(value.get("convertTo").is_none());
        assert_eq!(value["resume"], false);
        assert_eq!(value["mediaKind"], "video");
    }

    #[test]
    fn only_an_explicit_acceptance_counts() {
        assert!(accepted(&json!({ "accepted": true })));
        assert!(!accepted(&json!({})));
        assert!(!accepted(&json!({ "accepted": "true" })));
    }
}
