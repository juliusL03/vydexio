//! Resolves which engine executable to launch.
//!
//! Order: explicit override → bundled resource → staged repo build → dev
//! virtualenv → system Python (debug builds only). Release builds never fall
//! back to an arbitrary interpreter: a packaged app must run the engine that
//! shipped with it.

use std::path::{Path, PathBuf};

use crate::error::{AppError, ErrorCode};

#[derive(Clone, Debug)]
pub struct LaunchCommand {
    pub program: PathBuf,
    pub args: Vec<String>,
    pub cwd: Option<PathBuf>,
    pub ffmpeg_path: Option<PathBuf>,
}

#[derive(Clone, Debug)]
pub struct LaunchConfig {
    pub resource_dir: PathBuf,
    pub project_root: PathBuf,
    pub debug: bool,
}

impl LaunchConfig {
    pub fn new(resource_dir: PathBuf, project_root: PathBuf, debug: bool) -> Self {
        Self {
            resource_dir,
            project_root,
            debug,
        }
    }

    pub fn resolve(&self) -> Result<LaunchCommand, AppError> {
        let override_bin = std::env::var_os("VYDEXIO_ENGINE_BIN").map(PathBuf::from);
        self.resolve_with(override_bin.as_deref())
    }

    /// Resolve FFmpeg for the engine. Prefers an explicit env override, then a bundled
    /// binary in the app resources, then system PATH (private/dev builds).
    pub fn resolve_ffmpeg(&self) -> Option<PathBuf> {
        if let Some(path) = std::env::var_os("VYDEXIO_FFMPEG").map(PathBuf::from)
            && path.is_file()
        {
            return Some(path);
        }
        let name = ffmpeg_executable();
        let exe_dir = std::env::current_exe()
            .ok()
            .and_then(|path| path.parent().map(Path::to_path_buf));
        let mut candidates = vec![
            self.resource_dir.join("engine").join(&name),
            self.resource_dir.join("ffmpeg").join(&name),
            self.resource_dir.join("bin").join(&name),
            self.resource_dir.join(&name),
            self.project_root
                .join("src-tauri")
                .join("engine-dist")
                .join(&name),
            self.project_root
                .join("src-tauri")
                .join("binaries")
                .join(&name),
        ];
        if let Some(dir) = exe_dir {
            // Tauri externalBin is placed next to the main executable.
            candidates.insert(0, dir.join(&name));
        }
        for candidate in candidates {
            if candidate.is_file() {
                return Some(candidate);
            }
        }
        find_in_path(&[name.as_str()])
    }

    /// Separated from `resolve` so tests never mutate process-wide environment.
    pub fn resolve_with(&self, override_bin: Option<&Path>) -> Result<LaunchCommand, AppError> {
        let ffmpeg = self.resolve_ffmpeg();
        if let Some(bin) = override_bin {
            if bin.is_file() {
                return Ok(binary_command(bin, ffmpeg));
            }
            return Err(unavailable(
                "VYDEXIO_ENGINE_BIN does not point to an engine executable.",
            ));
        }

        for candidate in self.bundled_candidates() {
            if candidate.is_file() {
                return Ok(binary_command(&candidate, ffmpeg));
            }
        }

        if self.debug {
            let python = self.venv_python();
            if python.is_file() {
                return Ok(module_command(
                    python,
                    self.project_root.join("engine"),
                    ffmpeg,
                ));
            }
            if let Some(python) = find_in_path(system_python_names()) {
                return Ok(module_command(
                    python,
                    self.project_root.join("engine"),
                    ffmpeg,
                ));
            }
        }

        Err(unavailable(
            "The media engine is missing. Reinstall Vydexio or run scripts/build-engine.sh.",
        ))
    }

    fn bundled_candidates(&self) -> Vec<PathBuf> {
        let executable = engine_executable();
        vec![
            self.resource_dir.join("engine").join(&executable),
            // Defensive: some bundlers preserve the source directory name.
            self.resource_dir
                .join("engine")
                .join("vydexio-engine")
                .join(&executable),
            self.resource_dir.join(&executable),
            self.project_root
                .join("src-tauri")
                .join("engine-dist")
                .join("vydexio-engine")
                .join(&executable),
        ]
    }

    fn venv_python(&self) -> PathBuf {
        let venv = self.project_root.join("engine").join(".venv");
        if cfg!(windows) {
            venv.join("Scripts").join("python.exe")
        } else {
            venv.join("bin").join("python")
        }
    }
}

pub fn engine_executable() -> String {
    if cfg!(windows) {
        "vydexio-engine.exe".to_string()
    } else {
        "vydexio-engine".to_string()
    }
}

fn ffmpeg_executable() -> String {
    if cfg!(windows) {
        "ffmpeg.exe".to_string()
    } else {
        "ffmpeg".to_string()
    }
}

fn binary_command(program: &Path, ffmpeg_path: Option<PathBuf>) -> LaunchCommand {
    LaunchCommand {
        program: program.to_path_buf(),
        args: Vec::new(),
        cwd: program.parent().map(Path::to_path_buf),
        ffmpeg_path,
    }
}

fn module_command(python: PathBuf, cwd: PathBuf, ffmpeg_path: Option<PathBuf>) -> LaunchCommand {
    LaunchCommand {
        program: python,
        args: vec!["-m".to_string(), "vydexio_engine".to_string()],
        cwd: Some(cwd),
        ffmpeg_path,
    }
}

fn system_python_names() -> &'static [&'static str] {
    &["python3.12", "python3", "python"]
}

fn common_binary_dirs() -> Vec<PathBuf> {
    // GUI apps on macOS do not inherit the user's shell PATH, so Homebrew
    // locations must be checked explicitly. These are harmless fallbacks.
    let mut dirs = Vec::new();
    if let Some(path) = std::env::var_os("PATH") {
        dirs.extend(std::env::split_paths(&path));
    }
    for candidate in [
        "/opt/homebrew/bin",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
        "/opt/local/bin",
    ] {
        let dir = PathBuf::from(candidate);
        if !dirs.iter().any(|existing| existing == &dir) {
            dirs.push(dir);
        }
    }
    dirs
}

fn find_in_path(names: &[&str]) -> Option<PathBuf> {
    let directories = common_binary_dirs();

    for name in names {
        for directory in &directories {
            let candidate = directory.join(name);
            if candidate.is_file() {
                return Some(candidate);
            }
            #[cfg(windows)]
            {
                let with_suffix = directory.join(format!("{name}.exe"));
                if with_suffix.is_file() {
                    return Some(with_suffix);
                }
            }
        }
    }
    None
}

fn unavailable(message: &str) -> AppError {
    AppError::new(ErrorCode::EngineUnavailable, message)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config(root: &Path) -> LaunchConfig {
        LaunchConfig::new(root.join("resources"), root.to_path_buf(), false)
    }

    fn place(path: &Path) {
        std::fs::create_dir_all(path.parent().expect("parent")).expect("create dirs");
        std::fs::write(path, b"#!/bin/sh\n").expect("write executable");
    }

    #[test]
    fn prefers_the_bundled_resource_directory() {
        let root = tempfile::tempdir().expect("tempdir");
        let resource = root.path().join("resources");
        let bundled = resource.join("engine").join(engine_executable());
        place(&bundled);

        let command = config(root.path())
            .resolve_with(None)
            .expect("bundled engine");
        assert_eq!(command.program, bundled);
        assert!(command.args.is_empty());
        assert_eq!(command.cwd, Some(bundled.parent().unwrap().to_path_buf()));
    }

    #[test]
    fn falls_back_to_the_staged_repo_build() {
        let root = tempfile::tempdir().expect("tempdir");
        let staged = root
            .path()
            .join("src-tauri")
            .join("engine-dist")
            .join("vydexio-engine")
            .join(engine_executable());
        place(&staged);

        let command = config(root.path())
            .resolve_with(None)
            .expect("staged engine");
        assert_eq!(command.program, staged);
    }

    #[test]
    fn honours_an_explicit_override() {
        let root = tempfile::tempdir().expect("tempdir");
        let override_bin = root.path().join("custom-engine");
        place(&override_bin);

        let command = config(root.path())
            .resolve_with(Some(&override_bin))
            .expect("override");
        assert_eq!(command.program, override_bin);
    }

    #[test]
    fn rejects_a_missing_override_and_missing_release_engine() {
        let root = tempfile::tempdir().expect("tempdir");
        let missing = root.path().join("nope");
        let error = config(root.path())
            .resolve_with(Some(&missing))
            .expect_err("missing override");
        assert_eq!(error.code, ErrorCode::EngineUnavailable);

        let error = config(root.path()).resolve_with(None).expect_err("empty");
        assert_eq!(error.code, ErrorCode::EngineUnavailable);
    }

    #[test]
    fn debug_builds_can_use_the_engine_virtualenv() {
        let root = tempfile::tempdir().expect("tempdir");
        let python = if cfg!(windows) {
            root.path()
                .join("engine")
                .join(".venv")
                .join("Scripts")
                .join("python.exe")
        } else {
            root.path()
                .join("engine")
                .join(".venv")
                .join("bin")
                .join("python")
        };
        place(&python);

        let command = LaunchConfig::new(
            root.path().join("resources"),
            root.path().to_path_buf(),
            true,
        )
        .resolve_with(None)
        .expect("venv engine");
        assert_eq!(command.program, python);
        assert_eq!(command.args, ["-m", "vydexio_engine"]);
        assert_eq!(command.cwd, Some(root.path().join("engine")));
    }
}
