//! Vydexio shell.
//!
//! Sprint 8 adds the Python engine supervisor: probing, downloads, progress,
//! cancellation and engine lifecycle. UI contracts live in
//! `docs/architecture/INTEGRATION_CONTRACTS.md`.

mod browser;
mod commands;
mod db;
mod engine;
mod error;
mod models;
mod settings;
mod state;
mod storage;
mod url_policy;

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use tauri::{Emitter, Manager};

use state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            let handle = app.handle().clone();
            let data_dir = handle.path().app_data_dir()?;
            let cache_dir = handle.path().app_cache_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            std::fs::create_dir_all(&cache_dir)?;

            let mut connection = db::open(&data_dir.join("vydexio.db"))?;
            db::migrate(&mut connection)?;
            // A crash or forced quit leaves active rows behind; mark them interrupted.
            let _ = db::reconcile_interrupted(&connection);

            // Best effort: the app must still open if the folder is read-only.
            let download_folder = settings::ensure_download_folder(&handle).ok();
            let temp_folder = cache_dir.join("tmp");
            let _ = std::fs::create_dir_all(&temp_folder);

            // A crash or force-quit cannot run engine teardown; remove only the
            // partial names the engine itself creates.
            let mut cleanup_roots: Vec<&Path> = vec![temp_folder.as_path()];
            if let Some(folder) = download_folder.as_deref() {
                cleanup_roots.push(folder);
            }
            let _ = engine::cleanup_partials(&cleanup_roots);

            let project_root = Path::new(env!("CARGO_MANIFEST_DIR"))
                .parent()
                .map(Path::to_path_buf)
                .unwrap_or_else(|| PathBuf::from("."));
            let launch = engine::LaunchConfig::new(
                handle.path().resource_dir()?,
                project_root,
                cfg!(debug_assertions),
            );

            let on_notification: engine::NotificationHandler = {
                let handle = handle.clone();
                Arc::new(move |method, params| {
                    engine::handle_notification(&handle, method, params);
                })
            };
            let on_status: engine::StatusHandler = {
                let handle = handle.clone();
                Arc::new(move |version: Option<String>| {
                    let payload = match version {
                        Some(version) => serde_json::json!({
                            "state": "ready",
                            "version": version,
                        }),
                        None => serde_json::json!({ "state": "unavailable" }),
                    };
                    let _ = handle.emit("engine:status", payload);
                })
            };

            let engine = engine::EngineManager::new(
                launch,
                cache_dir.join("engine.log"),
                on_notification,
                on_status,
            );

            app.manage(AppState {
                db: Mutex::new(connection),
                data_dir,
                cache_dir,
                engine: engine.clone(),
            });

            // Start now so `app_bootstrap` reports the real status. A missing
            // engine is logged and retried on the next command; it is not fatal.
            engine.warm_up();
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_bootstrap,
            commands::analyze_url,
            commands::start_download,
            commands::pause_download,
            commands::resume_download,
            commands::retry_download,
            commands::cancel_download,
            commands::clear_queue,
            commands::remove_download,
            commands::list_queue,
            commands::choose_download_folder,
            commands::get_settings,
            commands::update_settings,
            commands::clear_temp_files,
            commands::get_app_info,
            commands::get_entitlement,
            commands::list_history,
            commands::remove_history_entry,
            commands::clear_history,
            commands::list_library,
            commands::library_refresh,
            commands::library_stats,
            commands::remove_library_item,
            commands::delete_library_file,
            commands::list_playlists,
            commands::create_playlist,
            commands::rename_playlist,
            commands::delete_playlist,
            commands::list_playlist_items,
            commands::add_to_playlist,
            commands::remove_from_playlist,
            commands::reorder_playlist_item,
            commands::open_file,
            commands::reveal_in_folder,
            browser::browser_open,
            browser::browser_navigate,
            browser::browser_back,
            browser::browser_forward,
            browser::browser_reload,
            browser::browser_set_bounds,
            browser::browser_resume,
            browser::browser_close,
            browser::browser_get_url,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Vydexio")
        .run(|app_handle, event| {
            if matches!(event, tauri::RunEvent::Exit)
                && let Some(state) = app_handle.try_state::<AppState>()
            {
                state.engine.shutdown();
            }
        });
}
