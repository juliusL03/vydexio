//! Storage accounting for the sidebar summary and Overview stats.

use std::path::Path;

use rusqlite::Connection;

use crate::db;
use crate::error::AppError;
use crate::models::StorageStats;

const MAX_DEPTH: usize = 32;

/// Walks the download folder (never following symlinks) so a broken link or an
/// external volume cannot create a cycle. Errors are skipped, not surfaced:
/// the summary is advisory, not a forensic report.
pub fn folder_bytes(folder: &Path) -> u64 {
    walk(folder, 0)
}

fn walk(path: &Path, depth: usize) -> u64 {
    if depth > MAX_DEPTH {
        return 0;
    }
    let Ok(entries) = std::fs::read_dir(path) else {
        return 0;
    };

    entries.flatten().fold(0u64, |total, entry| {
        let Ok(file_type) = entry.file_type() else {
            return total;
        };
        if file_type.is_symlink() {
            return total;
        }
        if file_type.is_dir() {
            return total.saturating_add(walk(&entry.path(), depth + 1));
        }
        let size = entry.metadata().map(|metadata| metadata.len()).unwrap_or(0);
        total.saturating_add(size)
    })
}

fn free_space(candidates: &[&Path]) -> u64 {
    candidates
        .iter()
        .find_map(|path| fs2::available_space(path).ok())
        .unwrap_or(0)
}

/// One pass over the filesystem plus three indexed aggregates.
pub fn collect(
    connection: &Connection,
    download_folder: &Path,
    temp_folder: &Path,
    fallback: &Path,
) -> Result<StorageStats, AppError> {
    Ok(StorageStats {
        download_folder_bytes: folder_bytes(download_folder),
        library_bytes: db::library_bytes(connection)?,
        temp_bytes: folder_bytes(temp_folder),
        free_disk_bytes: free_space(&[download_folder, fallback]),
        file_count: db::library_count(connection)?,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folder_walk_sums_nested_files_and_skips_symlinks() {
        let root = tempfile::tempdir().expect("temp dir");
        let nested = root.path().join("nested");
        std::fs::create_dir(&nested).expect("nested dir");
        std::fs::write(root.path().join("a.bin"), [0u8; 10]).expect("file a");
        std::fs::write(nested.join("b.bin"), [0u8; 32]).expect("file b");

        #[cfg(unix)]
        std::os::unix::fs::symlink(root.path(), nested.join("cycle")).expect("symlink");

        assert_eq!(folder_bytes(root.path()), 42);
    }

    #[test]
    fn missing_folder_is_zero_not_an_error() {
        assert_eq!(folder_bytes(Path::new("/definitely/not/here")), 0);
    }
}
