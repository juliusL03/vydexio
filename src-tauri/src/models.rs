//! Serialized IPC models. Every field is camelCase because these structures are
//! read directly by `src/types/ipc.ts` — keep the two files in lockstep.

use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum EngineStatus {
    #[default]
    Ready,
    Unavailable,
}

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum MediaKind {
    #[default]
    Video,
    Audio,
    Image,
    Other,
}

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    #[default]
    Dark,
    Light,
    System,
}

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
pub enum VideoQuality {
    Best,
    #[serde(rename = "1080p")]
    P1080,
    #[serde(rename = "720p")]
    P720,
    #[default]
    Ask,
}

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum AudioFormat {
    M4a,
    Mp3,
    Opus,
    Flac,
    #[default]
    Ask,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    #[serde(default)]
    pub theme: Theme,
    #[serde(default)]
    pub download_folder: String,
    #[serde(default = "default_concurrency")]
    pub concurrency: u8,
    #[serde(default)]
    pub default_video_quality: VideoQuality,
    #[serde(default)]
    pub default_audio_format: AudioFormat,
    #[serde(default)]
    pub keep_temp_files: bool,
    #[serde(default = "default_true")]
    pub auto_index_library: bool,
    #[serde(default = "default_true")]
    pub notifications: bool,
    #[serde(default = "default_true")]
    pub check_updates: bool,
}

fn default_concurrency() -> u8 {
    2
}

fn default_true() -> bool {
    true
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            theme: Theme::Dark,
            download_folder: String::new(),
            concurrency: default_concurrency(),
            default_video_quality: VideoQuality::Ask,
            default_audio_format: AudioFormat::Ask,
            keep_temp_files: false,
            auto_index_library: true,
            notifications: true,
            check_updates: true,
        }
    }
}

impl Settings {
    /// Clamps values that can arrive from an older store file.
    pub fn normalized(mut self, fallback_folder: String) -> Self {
        if self.download_folder.trim().is_empty() {
            self.download_folder = fallback_folder;
        }
        if !(1..=4).contains(&self.concurrency) {
            self.concurrency = default_concurrency();
        }
        self
    }
}

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EntitlementFeatures {
    pub max_concurrent: u8,
    pub audio_conversion: bool,
    pub bulk_actions: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Entitlement {
    pub plan: &'static str,
    pub status: &'static str,
    pub features: EntitlementFeatures,
}

impl Default for Entitlement {
    fn default() -> Self {
        Self {
            plan: "free",
            status: "local",
            features: EntitlementFeatures {
                max_concurrent: 2,
                audio_conversion: false,
                bulk_actions: false,
            },
        }
    }
}

#[derive(Clone, Copy, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadStats {
    pub total: u64,
    pub completed: u64,
    pub active: u64,
}

#[derive(Clone, Copy, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageStats {
    pub download_folder_bytes: u64,
    pub library_bytes: u64,
    pub temp_bytes: u64,
    pub free_disk_bytes: u64,
    pub file_count: u64,
}

/// Queue rows are not produced until Sprint 7 (`start_download`). The shape is
/// kept so the payload stays faithful to the contract.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadJob {
    pub id: String,
    pub title: String,
    pub source_url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_site: Option<String>,
    pub media_kind: MediaKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub format_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub quality_label: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub container: Option<String>,
    pub status: String,
    pub progress: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub speed_bps: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub eta_sec: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub downloaded_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_path: Option<String>,
    pub attempt: u32,
    pub is_resumable: bool,
    pub created_at: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub completed_at: Option<i64>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapPayload {
    pub app_version: String,
    pub engine: EngineStatus,
    pub settings: Settings,
    pub entitlement: Entitlement,
    pub queue: Vec<DownloadJob>,
    pub storage: StorageStats,
    pub stats: DownloadStats,
    pub first_run: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryItem {
    pub id: String,
    pub path: String,
    pub title: String,
    pub media_kind: MediaKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub container: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration_sec: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumbnail_path: Option<String>,
    pub added_at: i64,
    pub missing: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page<T> {
    pub items: Vec<T>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub next_cursor: Option<String>,
    pub total: u64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ListLibraryArgs {
    pub query: Option<String>,
    pub kind: Option<String>,
    pub sort: Option<String>,
    pub view: Option<String>,
    pub cursor: Option<String>,
    pub limit: Option<u32>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PathArgs {
    pub path: String,
}
