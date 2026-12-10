//! Vydexio shell.
//!
//! Sprint 1 registers plugins and window state only. Commands arrive with the
//! domains that need them (see docs/architecture/INTEGRATION_CONTRACTS.md).

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .run(tauri::generate_context!())
        .expect("error while running Vydexio");
}
