//! Vydexio shell.
//!
//! Sprint 7 adds the New Download commands (`analyze_url`, `start_download`,
//! `list_queue`, `choose_download_folder`) on top of the Sprint 6 shell, all
//! described in `docs/architecture/INTEGRATION_CONTRACTS.md`.

mod commands;
mod db;
mod error;
mod models;
mod settings;
mod state;
mod storage;
mod url_policy;

use std::sync::Mutex;

use tauri::Manager;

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

            // Best effort: the app must still open if the folder is read-only.
            let _ = settings::ensure_download_folder(&handle);

            app.manage(AppState {
                db: Mutex::new(connection),
                data_dir,
                cache_dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_bootstrap,
            commands::analyze_url,
            commands::start_download,
            commands::list_queue,
            commands::choose_download_folder,
            commands::list_library,
            commands::open_file,
            commands::reveal_in_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Vydexio");
}
