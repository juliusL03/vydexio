//! Lifecycle for one engine child process: spawn, handshake, frame routing,
//! stderr logging, timeouts and teardown.
//!
//! A single reader thread owns stdout, so a long probe cannot starve progress
//! notifications from an active download. Responses are matched by request id;
//! anything without an id is a notification.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStderr, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use serde_json::Value;

use super::launch::LaunchCommand;
use super::protocol::{Frame, PROTOCOL_VERSION, parse_ready, timeout_error, transport_error};
use crate::error::{AppError, ErrorCode};

pub const HANDSHAKE_TIMEOUT: Duration = Duration::from_secs(5);
const MAX_LOG_BYTES: u64 = 4 * 1024 * 1024;

/// Windows `CREATE_NO_WINDOW` keeps a console subsystem engine invisible.
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

pub type NotificationHandler = Arc<dyn Fn(&str, &Value) + Send + Sync>;
pub type ExitHandler = Arc<dyn Fn() + Send + Sync>;

type Reply = Result<Value, AppError>;

pub struct EngineProcess {
    child: Mutex<Child>,
    stdin: Mutex<ChildStdin>,
    pending: Arc<Mutex<HashMap<String, Sender<Reply>>>>,
    next_id: AtomicU64,
    alive: Arc<AtomicBool>,
    reader: Mutex<Option<JoinHandle<()>>>,
    stderr: Mutex<Option<JoinHandle<()>>>,
}

impl EngineProcess {
    pub fn spawn(
        command: &LaunchCommand,
        token: &str,
        log_path: &Path,
        on_notification: NotificationHandler,
        on_exit: ExitHandler,
    ) -> Result<(Arc<Self>, String), AppError> {
        truncate_log(log_path);

        let mut process = Command::new(&command.program);
        process
            .args(&command.args)
            .env("VYDEXIO_ENGINE_TOKEN", token)
            .env("VYDEXIO_PROTOCOL", PROTOCOL_VERSION.to_string())
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        if let Some(cwd) = &command.cwd {
            process.current_dir(cwd);
        }
        if let Some(ffmpeg) = &command.ffmpeg_path {
            process.env("VYDEXIO_FFMPEG", ffmpeg);
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            process.creation_flags(CREATE_NO_WINDOW);
        }

        let mut child = process.spawn().map_err(|error| {
            AppError::new(
                ErrorCode::EngineUnavailable,
                "The media engine could not start.",
            )
            .with_detail(error.to_string())
            .retryable(true)
        })?;

        let stdin = take(child.stdin.take(), "stdin")?;
        let stdout = take(child.stdout.take(), "stdout")?;
        let stderr = take(child.stderr.take(), "stderr")?;

        let alive = Arc::new(AtomicBool::new(true));
        let pending: Arc<Mutex<HashMap<String, Sender<Reply>>>> =
            Arc::new(Mutex::new(HashMap::new()));
        let (ready_tx, ready_rx) = mpsc::channel();

        let reader = spawn_reader(
            BufReader::new(stdout),
            pending.clone(),
            on_notification,
            on_exit,
            alive.clone(),
            ready_tx,
            token.to_string(),
        );

        let stderr_handle = spawn_stderr_logger(BufReader::new(stderr), log_path.to_path_buf());

        let engine = Arc::new(Self {
            child: Mutex::new(child),
            stdin: Mutex::new(stdin),
            pending,
            next_id: AtomicU64::new(0),
            alive,
            reader: Mutex::new(Some(reader)),
            stderr: Mutex::new(Some(stderr_handle)),
        });

        match ready_rx.recv_timeout(HANDSHAKE_TIMEOUT) {
            Ok(Ok(version)) => Ok((engine, version)),
            Ok(Err(error)) => {
                engine.kill();
                Err(error)
            }
            Err(_) => {
                engine.kill();
                Err(timeout_error(
                    "The media engine did not finish starting in time.",
                ))
            }
        }
    }

    pub fn is_alive(&self) -> bool {
        self.alive.load(Ordering::SeqCst)
    }

    pub fn call(&self, method: &str, params: Value, timeout: Duration) -> Reply {
        if !self.is_alive() {
            return Err(transport_error(
                "The media engine is not running. Try again.",
            ));
        }

        let id = format!("req-{}", self.next_id.fetch_add(1, Ordering::Relaxed) + 1);
        let (sender, receiver) = mpsc::channel();
        match self.pending.lock() {
            Ok(mut pending) => {
                pending.insert(id.clone(), sender);
            }
            Err(_) => return Err(transport_error("The engine request queue is poisoned.")),
        }

        let frame = serde_json::json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": method,
            "params": params,
        });
        let mut line = match serde_json::to_string(&frame) {
            Ok(line) => line,
            Err(error) => {
                self.forget(&id);
                return Err(
                    AppError::internal("The request could not be encoded for the engine.")
                        .with_detail(error.to_string()),
                );
            }
        };
        line.push('\n');

        let written = self
            .stdin
            .lock()
            .map_err(|_| transport_error("The engine input stream is poisoned."))
            .and_then(|mut stdin| {
                stdin
                    .write_all(line.as_bytes())
                    .and_then(|()| stdin.flush())
                    .map_err(|error| {
                        transport_error("The media engine stopped responding.")
                            .with_detail(error.to_string())
                    })
            });

        if let Err(error) = written {
            self.forget(&id);
            self.kill();
            return Err(error);
        }

        match receiver.recv_timeout(timeout) {
            Ok(reply) => reply,
            Err(RecvTimeoutError::Timeout) => {
                self.forget(&id);
                self.kill();
                Err(timeout_error(
                    "The media engine stopped responding and was restarted.",
                ))
            }
            Err(RecvTimeoutError::Disconnected) => {
                Err(transport_error("The media engine stopped unexpectedly."))
            }
        }
    }

    pub fn shutdown(&self, timeout: Duration) {
        if self.is_alive() {
            let _ = self.call("shutdown", serde_json::json!({}), timeout);
        }
        self.kill();
        if let Ok(mut reader) = self.reader.lock()
            && let Some(handle) = reader.take()
        {
            let _ = handle.join();
        }
        if let Ok(mut stderr) = self.stderr.lock()
            && let Some(handle) = stderr.take()
        {
            let _ = handle.join();
        }
    }

    pub fn kill(&self) {
        self.alive.store(false, Ordering::SeqCst);
        if let Ok(mut child) = self.child.lock() {
            let _ = child.kill();
            let _ = child.wait();
        }
        drain_pending(&self.pending);
    }

    fn forget(&self, id: &str) {
        if let Ok(mut pending) = self.pending.lock() {
            pending.remove(id);
        }
    }
}

impl Drop for EngineProcess {
    fn drop(&mut self) {
        self.alive.store(false, Ordering::SeqCst);
        if let Ok(mut child) = self.child.lock() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn take<T>(value: Option<T>, stream: &str) -> Result<T, AppError> {
    value.ok_or_else(|| {
        AppError::new(
            ErrorCode::EngineCrash,
            "The media engine did not expose its protocol streams.",
        )
        .with_detail(format!("missing {stream}"))
    })
}

#[allow(clippy::too_many_arguments)]
fn spawn_reader(
    stdout: BufReader<ChildStdout>,
    pending: Arc<Mutex<HashMap<String, Sender<Reply>>>>,
    on_notification: NotificationHandler,
    on_exit: ExitHandler,
    alive: Arc<AtomicBool>,
    ready: Sender<Result<String, AppError>>,
    token: String,
) -> JoinHandle<()> {
    thread::Builder::new()
        .name("vydexio-engine-reader".into())
        .spawn(move || {
            let lines = stdout.lines();
            let mut ready_sent = false;

            for line in lines {
                let line = match line {
                    Ok(line) => line,
                    Err(_) => break,
                };
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                let frame = match Frame::parse(trimmed) {
                    Ok(frame) => frame,
                    Err(error) => {
                        if !ready_sent {
                            ready_sent = true;
                            let _ = ready.send(Err(error));
                            break;
                        }
                        continue;
                    }
                };

                if !ready_sent {
                    ready_sent = true;
                    let parsed = parse_ready(&frame, &token);
                    let failed = parsed.is_err();
                    let _ = ready.send(parsed.map(|ready| ready.engine_version));
                    if failed {
                        break;
                    }
                    continue;
                }

                if let Some(id) = frame.id {
                    let reply = match frame.error {
                        Some(error) => Err(error.into_app_error()),
                        None => Ok(frame.result.unwrap_or(Value::Null)),
                    };
                    if let Ok(mut pending) = pending.lock()
                        && let Some(sender) = pending.remove(&id)
                    {
                        let _ = sender.send(reply);
                    }
                    continue;
                }

                if let (Some(method), Some(params)) = (frame.method, frame.params) {
                    on_notification(&method, &params);
                }
            }

            alive.store(false, Ordering::SeqCst);
            if !ready_sent {
                let _ = ready.send(Err(transport_error(
                    "The media engine exited before it was ready.",
                )));
            }
            drain_pending(&pending);
            on_exit();
        })
        .expect("spawn engine reader thread")
}

fn drain_pending(pending: &Mutex<HashMap<String, Sender<Reply>>>) {
    let waiting: Vec<Sender<Reply>> = match pending.lock() {
        Ok(mut pending) => pending.drain().map(|(_, sender)| sender).collect(),
        Err(_) => Vec::new(),
    };
    for sender in waiting {
        let _ = sender.send(Err(transport_error(
            "The media engine stopped unexpectedly.",
        )));
    }
}

fn spawn_stderr_logger(stderr: BufReader<ChildStderr>, log_path: PathBuf) -> JoinHandle<()> {
    thread::Builder::new()
        .name("vydexio-engine-stderr".into())
        .spawn(move || {
            let mut file = std::fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(&log_path)
                .ok();
            for line in stderr.lines().map_while(Result::ok) {
                let line = redact_log_line(&line);
                if let Some(file) = file.as_mut() {
                    let _ = writeln!(file, "{line}");
                    let _ = file.flush();
                }
                if cfg!(debug_assertions) {
                    eprintln!("[engine] {line}");
                }
            }
        })
        .expect("spawn engine stderr thread")
}

fn redact_log_line(line: &str) -> String {
    // Never persist full URLs with query strings/fragments; keep scheme+host only (SECURITY.md T9).
    let mut out = String::with_capacity(line.len());
    let mut rest = line;
    loop {
        let start = match (rest.find("https://"), rest.find("http://")) {
            (Some(a), Some(b)) => Some(a.min(b)),
            (Some(a), None) => Some(a),
            (None, Some(b)) => Some(b),
            (None, None) => None,
        };
        let Some(start) = start else { break };
        let (before, url_and_after) = rest.split_at(start);
        out.push_str(before);
        let end = url_and_after
            .find(|ch: char| {
                ch.is_whitespace() || matches!(ch, '"' | '\'' | '<' | '>' | ')' | ']' | ',')
            })
            .unwrap_or(url_and_after.len());
        let (url, after) = url_and_after.split_at(end);
        let scheme_end = url.find("://").map(|i| i + 3).unwrap_or(0);
        let host_end = url[scheme_end..]
            .find(['/', '?', '#'])
            .map(|i| scheme_end + i)
            .unwrap_or(url.len());
        out.push_str(&url[..host_end]);
        if host_end < url.len() {
            out.push_str("/…");
        }
        rest = after;
    }
    if out.is_empty() {
        line.to_string()
    } else {
        out.push_str(rest);
        out
    }
}

fn truncate_log(path: &Path) {
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if std::fs::metadata(path).is_ok_and(|metadata| metadata.len() > MAX_LOG_BYTES) {
        let _ = std::fs::remove_file(path);
    }
}

/// Removes partial work left behind by a crash or forced quit.
///
/// The engine downloads into a hidden `.vydexio-<jobId>` directory inside the
/// destination folder and only renames the finished file into place, so an
/// interrupted run leaves a directory rather than a half-written media file.
/// Legacy `<jobId>.part` files are still swept. Only names the engine creates
/// are touched; user files are never deleted by this scan.
pub fn cleanup_partials(directories: &[&Path]) -> usize {
    let mut removed = 0;
    for directory in directories {
        let Ok(entries) = std::fs::read_dir(directory) else {
            continue;
        };
        for entry in entries.flatten() {
            let name = entry.file_name();
            let Some(name) = name.to_str() else {
                continue;
            };
            let Ok(kind) = entry.file_type() else {
                continue;
            };
            // Work dirs (.vydexio-<id>) may belong to paused/interrupted jobs that
            // can be resumed after restart, so they are not swept blindly here.
            // Legacy partial files are always safe to remove.
            if is_engine_partial_file(name)
                && kind.is_file()
                && std::fs::remove_file(entry.path()).is_ok()
            {
                removed += 1;
            }
        }
    }
    removed
}

/// `.vydexio-<jobId>` staging directory.
#[allow(dead_code)]
fn is_engine_work_dir(name: &str) -> bool {
    let Some(id) = name.strip_prefix(".vydexio-") else {
        return false;
    };
    !id.is_empty()
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

/// Legacy `.job-id.part` files and `.job-id.converted.ext` leftovers.
fn is_engine_partial_file(name: &str) -> bool {
    let Some(rest) = name.strip_prefix('.') else {
        return false;
    };
    if let Some(id) = rest.strip_suffix(".part") {
        return !id.is_empty()
            && id
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
    }
    // `.job-id.converted.mp4`
    let mut parts = rest.split('.');
    let Some(id) = parts.next() else {
        return false;
    };
    if id.is_empty()
        || !id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return false;
    }
    let Some(extension) = parts.next() else {
        return false;
    };
    extension == "converted"
        && parts
            .next()
            .is_some_and(|ext| !ext.is_empty() && ext.chars().all(|c| c.is_ascii_alphanumeric()))
        && parts.next().is_none()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn partial_names_are_recognised_narrowly() {
        assert!(is_engine_work_dir(".vydexio-job-1"));
        assert!(!is_engine_work_dir(".vydexio-"));
        assert!(!is_engine_work_dir("vydexio-job-1"));
        assert!(!is_engine_work_dir(".other-job-1"));
        assert!(is_engine_partial_file(".job-1.part"));
        assert!(is_engine_partial_file(".job_1.converted.mp4"));
        assert!(!is_engine_partial_file("job-1.part"));
        assert!(!is_engine_partial_file(".job-1.mp4"));
        assert!(!is_engine_partial_file(".part"));
        assert!(!is_engine_partial_file("..part"));
    }

    #[test]
    fn redacts_urls_to_scheme_and_host() {
        assert_eq!(
            redact_log_line("GET https://example.com/watch?v=secret&sig=1#frag"),
            "GET https://example.com/…"
        );
        assert_eq!(
            redact_log_line("http://127.0.0.1:8080/path?q=1 then https://a.test/x"),
            "http://127.0.0.1:8080/… then https://a.test/…"
        );
        assert_eq!(redact_log_line("no url here"), "no url here");
    }

    #[test]
    fn cleanup_removes_only_engine_partials() {
        let root = tempfile::tempdir().expect("tempdir");
        std::fs::create_dir(root.path().join(".vydexio-job-2")).expect("work dir");
        std::fs::write(
            root.path().join(".vydexio-job-2").join("media.mp4"),
            b"staged",
        )
        .expect("staged file");
        std::fs::write(root.path().join(".job-1.part"), b"part").expect("partial");
        std::fs::write(root.path().join(".job-1.converted.m4a"), b"converted").expect("converted");
        std::fs::write(root.path().join("keep.mp4"), b"keep").expect("keep");
        std::fs::write(root.path().join("notes.part"), b"user").expect("user file");

        let removed = cleanup_partials(&[root.path()]);
        // Work dirs are preserved (may belong to resumable paused/interrupted jobs).
        assert_eq!(removed, 2);
        assert!(root.path().join(".vydexio-job-2").exists());
        assert!(!root.path().join(".job-1.part").exists());
        assert!(!root.path().join(".job-1.converted.m4a").exists());
        assert!(root.path().join("keep.mp4").exists());
        assert!(root.path().join("notes.part").exists());
    }
}
