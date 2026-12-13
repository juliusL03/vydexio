//! Preferences live in `tauri-plugin-store` (ADR-004), never in SQLite.

use std::path::PathBuf;

use tauri::path::BaseDirectory;
use tauri::{AppHandle, Manager};
use tauri_plugin_store::StoreExt;

use crate::error::AppError;
use crate::models::Settings;

const STORE_FILE: &str = "settings.json";
const STORE_KEY: &str = "settings";

/// `<Downloads>/VYDEXIO`, falling back to the app data directory.
pub fn default_download_folder(app: &AppHandle) -> PathBuf {
    app.path()
        .download_dir()
        .or_else(|_| app.path().resolve("downloads", BaseDirectory::AppData))
        .unwrap_or_else(|_| app.path().app_data_dir().unwrap_or_default())
        .join("VYDEXIO")
}

/// Reads the store, repairs missing fields and clamps legacy values.
pub fn load(app: &AppHandle) -> Result<Settings, AppError> {
    let store = app.store(STORE_FILE).map_err(store_error)?;
    let stored = store
        .get(STORE_KEY)
        .and_then(|value| serde_json::from_value::<Settings>(value).ok())
        .unwrap_or_default();

    Ok(stored.normalized(default_download_folder(app).to_string_lossy().to_string()))
}

/// Persists the full settings object. The UI always sends a complete `Settings`
/// so a partial write can never drop a field.
pub fn save(app: &AppHandle, settings: &Settings) -> Result<(), AppError> {
    let store = app.store(STORE_FILE).map_err(store_error)?;
    store.set(STORE_KEY, serde_json::to_value(settings)?);
    store.save().map_err(store_error)?;
    Ok(())
}

/// Creates the download folder if it is missing. Called during bootstrap.
pub fn ensure_download_folder(app: &AppHandle) -> Result<PathBuf, AppError> {
    let folder = PathBuf::from(load(app)?.download_folder);
    std::fs::create_dir_all(&folder)?;
    Ok(folder)
}

fn store_error(error: tauri_plugin_store::Error) -> AppError {
    AppError::new(
        crate::error::ErrorCode::Io,
        "Your settings could not be read.",
    )
    .with_detail(error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{AudioFormat, Theme, VideoQuality};

    #[test]
    fn defaults_match_the_contract() {
        let settings = Settings::default();

        assert_eq!(settings.theme, Theme::Dark);
        assert_eq!(settings.concurrency, 2);
        assert_eq!(settings.default_video_quality, VideoQuality::Ask);
        assert_eq!(settings.default_audio_format, AudioFormat::Ask);
        assert!(!settings.keep_temp_files);
        assert!(settings.auto_index_library);
        assert!(settings.notifications);
        assert!(settings.check_updates);
    }

    #[test]
    fn normalization_fills_the_folder_and_clamps_concurrency() {
        let settings = Settings {
            download_folder: "  ".into(),
            concurrency: 9,
            ..Default::default()
        }
        .normalized("/Users/test/Downloads/VYDEXIO".into());

        assert_eq!(settings.download_folder, "/Users/test/Downloads/VYDEXIO");
        assert_eq!(settings.concurrency, 2);
    }
}
