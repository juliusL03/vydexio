use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use rusqlite::Connection;

use crate::engine::EngineManager;

/// Managed state shared by every command. The connection is serialized behind a
/// mutex because `rusqlite::Connection` is not `Sync`; command bodies never hold
/// the lock across an await point.
pub struct AppState {
    pub db: Mutex<Connection>,
    pub data_dir: PathBuf,
    pub cache_dir: PathBuf,
    pub engine: Arc<EngineManager>,
}
