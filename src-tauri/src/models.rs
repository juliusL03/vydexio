//! Serialized IPC models. Every field is camelCase because these structures are
//! read directly by `src/types/ipc.ts` — keep the two files in lockstep.

use serde::{Deserialize, Serialize};

use crate::error::ErrorCode;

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

impl MediaKind {
    /// Database/engine representation.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Video => "video",
            Self::Audio => "audio",
            Self::Image => "image",
            Self::Other => "other",
        }
    }

    pub fn from_db(value: &str) -> Self {
        match value {
            "audio" => Self::Audio,
            "image" => Self::Image,
            "other" => Self::Other,
            _ => Self::Video,
        }
    }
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

/// Why a source refused the download. Never used to offer a bypass.
// The probe engine constructs these from Sprint 8; the analyzer command only
// validates and reports engine-unavailable in Sprint 7.
#[allow(dead_code)]
#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum RestrictReason {
    Drm,
    Auth,
    Geo,
    Paywall,
}

#[allow(dead_code)]
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaFormat {
    pub id: String,
    /// Preformatted for display, e.g. `"1080p · MP4 · H.264"`.
    pub label: String,
    pub container: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fps: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bitrate_kbps: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size_bytes: Option<u64>,
    pub has_audio: bool,
    /// True when the size is derived, not reported by the source.
    pub estimate_only: bool,
}

#[allow(dead_code)]
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioTarget {
    pub id: String,
    /// Preformatted for display, e.g. `"M4A · 256 kbps · compressed"`.
    pub label: String,
    pub container: String,
    pub codec: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bitrate_kbps: Option<u32>,
    /// Shown when conversion is lossy-to-lossy.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

/// Result of `analyze_url`. Internally tagged by `state` to mirror the TypeScript
/// discriminated union exactly. Constructed by the engine bridge in Sprint 8.
#[allow(dead_code)]
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(
    tag = "state",
    rename_all = "lowercase",
    rename_all_fields = "camelCase"
)]
pub enum AnalyzeResult {
    Ok {
        media_kind: MediaKind,
        title: String,
        source_site: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        duration_sec: Option<f64>,
        #[serde(skip_serializing_if = "Option::is_none")]
        thumbnail_url: Option<String>,
        formats: Vec<MediaFormat>,
        audio_targets: Vec<AudioTarget>,
        canonical_url: String,
    },
    Restricted {
        reason: RestrictReason,
        #[serde(skip_serializing_if = "Option::is_none")]
        source_site: Option<String>,
    },
    Unavailable {
        #[serde(skip_serializing_if = "Option::is_none")]
        source_site: Option<String>,
    },
    Unsupported {
        #[serde(skip_serializing_if = "Option::is_none")]
        source_site: Option<String>,
    },
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyzeArgs {
    pub url: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartDownloadArgs {
    pub url: String,
    #[serde(default)]
    pub format_id: Option<String>,
    pub media_kind: MediaKind,
    #[serde(default)]
    pub output_name: Option<String>,
    #[serde(default)]
    pub convert_to: Option<String>,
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
                max_concurrent: 4,
                audio_conversion: true,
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

/// A queue row. `start_download` inserts it with `status = "waiting"`; the
/// engine owns progress and completion from Sprint 8 onward.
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
    /// Requested audio conversion target; internal only, not sent over IPC.
    #[serde(skip)]
    pub convert_to: Option<String>,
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
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<ErrorCode>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_message: Option<String>,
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
pub struct HistoryEntry {
    pub id: String,
    pub title: String,
    pub source_url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source_site: Option<String>,
    pub media_kind: MediaKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub quality_label: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub container: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_size_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration_sec: Option<f64>,
    pub outcome: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<ErrorCode>,
    pub occurred_at: i64,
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

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ListHistoryArgs {
    pub query: Option<String>,
    pub kind: Option<String>,
    pub outcome: Option<String>,
    pub sort: Option<String>,
    pub cursor: Option<String>,
    pub limit: Option<u32>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PathArgs {
    pub path: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IdArgs {
    pub id: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryRefreshResult {
    pub scanned: u64,
    pub missing: u64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryFooterStats {
    pub count: u64,
    pub total_bytes: u64,
}

#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SettingsPatch {
    pub theme: Option<Theme>,
    pub download_folder: Option<String>,
    pub concurrency: Option<u8>,
    pub default_video_quality: Option<VideoQuality>,
    pub default_audio_format: Option<AudioFormat>,
    pub keep_temp_files: Option<bool>,
    pub auto_index_library: Option<bool>,
    pub notifications: Option<bool>,
    pub check_updates: Option<bool>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub version: String,
    pub os: String,
    pub arch: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClearTempResult {
    pub bytes_freed: u64,
    pub removed_entries: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettingsArgs {
    pub patch: SettingsPatch,
}

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum PlaylistKind {
    #[default]
    Playlist,
    Folder,
    Jam,
}

impl PlaylistKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Playlist => "playlist",
            Self::Folder => "folder",
            Self::Jam => "jam",
        }
    }

    pub fn from_db(value: &str) -> Self {
        match value {
            "folder" => Self::Folder,
            "jam" => Self::Jam,
            _ => Self::Playlist,
        }
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Playlist {
    pub id: String,
    pub name: String,
    pub kind: PlaylistKind,
    pub created_at: i64,
    pub updated_at: i64,
    pub item_count: u64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistItem {
    pub id: String,
    pub playlist_id: String,
    pub library_item_id: String,
    pub position: i64,
    pub added_at: i64,
    pub title: String,
    pub path: String,
    pub media_kind: MediaKind,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub container: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration_sec: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumbnail_path: Option<String>,
    pub missing: bool,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatePlaylistArgs {
    pub name: String,
    #[serde(default)]
    pub kind: PlaylistKind,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenamePlaylistArgs {
    pub id: String,
    pub name: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddToPlaylistArgs {
    pub playlist_id: String,
    pub library_item_id: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoveFromPlaylistArgs {
    pub playlist_id: String,
    pub item_id: String,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReorderPlaylistItemArgs {
    pub playlist_id: String,
    pub item_id: String,
    pub position: i64,
}

#[cfg(test)]
mod tests {
    use super::Entitlement;

    #[test]
    fn local_entitlement_matches_the_account_spec() {
        let entitlement = Entitlement::default();
        assert_eq!(entitlement.plan, "free");
        assert_eq!(entitlement.status, "local");
        assert_eq!(entitlement.features.max_concurrent, 4);
        assert!(entitlement.features.audio_conversion);
        assert!(!entitlement.features.bulk_actions);
    }
}
