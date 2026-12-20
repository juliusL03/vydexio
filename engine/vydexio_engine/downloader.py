"""Download scheduling, progress notifications, cancellation, atomic rename.

Each job owns one yt-dlp child process and a hidden staging directory inside the
destination folder. Cancellation kills the process group, which keeps a hung
network read from blocking the engine. A completed file is fsynced and renamed
into place, then the staging directory is removed.
"""

from __future__ import annotations

import os
import re
import shutil
import signal
import subprocess
import threading
import time
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

from . import paths, policy
from .convert import convert_audio, thumbnail as extract_thumbnail
from .errors import EngineError
from .ytdlp import child_command

_PROGRESS_PREFIX = "VYDEXIO "
_PROGRESS_TEMPLATE = (
    "download:VYDEXIO %(progress.downloaded_bytes)s %(progress.total_bytes)s "
    "%(progress.total_bytes_estimate)s %(progress.speed)s %(progress.eta)s"
)
_FORMAT_ID = re.compile(r"^[A-Za-z0-9_.:-]{1,64}$")
_STAGED_NAME = "media.%(ext)s"
_CREATE_NEW_PROCESS_GROUP = 0x00000200


@dataclass(slots=True)
class DownloadJob:
    job_id: str
    url: str
    output_dir: Path
    temp_dir: Path
    output_name: str
    format_id: str | None
    convert_to: str | None
    resume: bool
    media_kind: str = "video"
    cancel_event: threading.Event = field(default_factory=threading.Event)
    delete_partial: bool = True
    stop_state: str = "canceled"  # canceled | paused
    work_dir: Path | None = None
    target: Path | None = None
    process: subprocess.Popen | None = None
    thread: threading.Thread | None = None
    last_emit: float = 0.0


class DownloadManager:
    def __init__(
        self,
        notify: Callable[[str, dict], None],
        *,
        command_factory: Callable[[list[str]], list[str]] = child_command,
        popen: Callable[..., subprocess.Popen] = subprocess.Popen,
        converter: Callable[..., None] = convert_audio,
        thumbnailer: Callable[..., None] = extract_thumbnail,
    ) -> None:
        self._notify = notify
        self._command_factory = command_factory
        self._popen = popen
        self._converter = converter
        self._thumbnailer = thumbnailer
        self._lock = threading.Lock()
        self._jobs: dict[str, DownloadJob] = {}
        self._shutting_down = False

    def start(self, params: dict) -> None:
        job = self._prepare(params)
        with self._lock:
            if self._shutting_down:
                raise EngineError("E_ENGINE_CRASH", "The engine is shutting down.", retryable=False)
            if job.job_id in self._jobs:
                raise EngineError(
                    "E_INTERNAL",
                    "That download is already running.",
                    retryable=False,
                )
            self._jobs[job.job_id] = job

        thread = threading.Thread(
            target=self._run,
            args=(job,),
            name=f"download-{job.job_id[:8]}",
            daemon=True,
        )
        job.thread = thread
        thread.start()

    def cancel(self, job_id: str, delete_partial: bool) -> None:
        self._stop(job_id, delete_partial=delete_partial, stop_state="canceled")

    def pause(self, job_id: str) -> bool:
        """Stops the transfer but keeps staging for a later resume."""
        return self._stop(job_id, delete_partial=False, stop_state="paused")

    def _stop(self, job_id: str, *, delete_partial: bool, stop_state: str) -> bool:
        with self._lock:
            job = self._jobs.get(job_id)
        if job is None:
            return False

        job.delete_partial = delete_partial
        job.stop_state = stop_state
        job.cancel_event.set()
        _terminate(job.process)
        if job.thread is not None:
            job.thread.join(timeout=10)
        if delete_partial and job.work_dir is not None:
            paths.remove_tree(job.work_dir)
        with self._lock:
            self._jobs.pop(job_id, None)
        return True

    def shutdown(self) -> None:
        with self._lock:
            self._shutting_down = True
            jobs = list(self._jobs.values())
        for job in jobs:
            job.delete_partial = False
            job.cancel_event.set()
            _terminate(job.process)
        for job in jobs:
            if job.thread is not None:
                job.thread.join(timeout=5)

    def _prepare(self, params: dict) -> DownloadJob:
        job_id = _required_string(params, "jobId")
        url = policy.assert_supported_url(_required_string(params, "url"))
        output_dir = _directory(params, "outputDir")
        temp_dir = _directory(params, "tempDir")
        output_name = _required_string(params, "outputName")
        format_id = _optional_string(params, "formatId")
        convert_to = _optional_string(params, "convertTo")
        media_kind = (_optional_string(params, "mediaKind") or "video").lower()
        resume = bool(params.get("resume", False))

        if format_id is not None and not _FORMAT_ID.fullmatch(format_id):
            raise EngineError(
                "E_INTERNAL",
                "That format identifier is not valid.",
                retryable=False,
            )

        extension = convert_to or paths.extension_of(output_name) or "mp4"
        output_name = paths.sanitize_output_name(
            paths.with_extension(output_name, extension),
            fallback=f"download.{extension}",
        )
        target = paths.unique_target(output_dir, output_name)
        work_dir = paths.work_dir(output_dir, job_id)
        if not resume:
            paths.remove_tree(work_dir)

        return DownloadJob(
            job_id=job_id,
            url=url,
            output_dir=output_dir,
            temp_dir=temp_dir,
            output_name=output_name,
            format_id=format_id,
            convert_to=convert_to,
            resume=resume,
            media_kind=media_kind,
            work_dir=work_dir,
            target=target,
        )

    def _run(self, job: DownloadJob) -> None:
        assert job.work_dir is not None
        assert job.target is not None
        tail: deque[str] = deque(maxlen=40)
        try:
            command = self._command(job)
            process = self._popen(
                command,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                start_new_session=os.name != "nt",
                **(
                    {"creationflags": _CREATE_NEW_PROCESS_GROUP}
                    if os.name == "nt"
                    else {}
                ),
            )
            job.process = process
            assert process.stdout is not None
            with process.stdout:
                for line in process.stdout:
                    if job.cancel_event.is_set():
                        break
                    stripped = line.strip()
                    if not stripped:
                        continue
                    if stripped.startswith(_PROGRESS_PREFIX):
                        self._emit_progress(job, stripped)
                    else:
                        tail.append(stripped)
            process.wait()
        except EngineError as error:
            self._fail(job, error)
            return
        except OSError as error:
            self._fail(
                job,
                EngineError(
                    "E_ENGINE_UNAVAILABLE",
                    "The downloader could not start.",
                    retryable=True,
                    detail=str(error),
                ),
            )
            return

        if job.cancel_event.is_set():
            _terminate(job.process)
            if job.delete_partial:
                paths.remove_tree(job.work_dir)
            resumable = job.stop_state == "paused" and job.work_dir is not None and job.work_dir.exists()
            self._notify("job.state", {"jobId": job.job_id, "state": job.stop_state, "resumable": resumable})
            self._forget(job.job_id)
            return

        process = job.process
        returncode = process.returncode if process is not None else -1
        if returncode != 0:
            failure = policy.error_from_text("\n".join(tail))
            paths.remove_tree(job.work_dir)
            self._fail(job, failure)
            return

        try:
            final = self._finalize(job)
        except EngineError as error:
            paths.remove_tree(job.work_dir)
            self._fail(job, error)
            return

        paths.remove_tree(job.work_dir)
        size = final.stat().st_size
        container = paths.extension_of(final.name) or "mp4"
        self._notify(
            "job.completed",
            {
                "jobId": job.job_id,
                "path": str(final),
                "sizeBytes": size,
                "container": container,
            },
        )
        self._forget(job.job_id)

    def _command(self, job: DownloadJob) -> list[str]:
        assert job.work_dir is not None
        arguments = [
            "--no-playlist",
            "--no-warnings",
            "--no-colors",
            "--newline",
            "--no-part",
            "--no-call-home",
            "--progress-template",
            _PROGRESS_TEMPLATE,
            "-o",
            str(job.work_dir / _STAGED_NAME),
        ]
        ffmpeg = os.environ.get("VYDEXIO_FFMPEG") or shutil.which("ffmpeg")
        if ffmpeg:
            # yt-dlp needs ffmpeg for merging separate video+audio streams and
            # for some post-processing. The GUI app may not inherit shell PATH.
            arguments.extend(["--ffmpeg-location", ffmpeg])
        if job.resume:
            arguments.append("--continue")
        if job.format_id and job.format_id != "original":
            if job.media_kind == "video" and not job.convert_to:
                # The selected video stream may be video-only (no audio). Prefer it
                # as-is when it already carries audio, otherwise merge best audio;
                # fall back to a complete "best" file rather than a silent one.
                target_ext = (paths.extension_of(job.output_name) or "mp4").lower()
                audio = _compatible_audio(target_ext)
                arguments.extend(
                    [
                        "-f",
                        f"{job.format_id}[acodec!=none]/{job.format_id}+{audio}/best",
                        "--merge-output-format",
                        target_ext,
                    ]
                )
            else:
                arguments.extend(["-f", job.format_id])
        elif job.convert_to:
            arguments.extend(["-f", "bestaudio/best"])
        elif job.media_kind == "video":
            # Never download a silent video: require merged video+audio by default.
            target_ext = (paths.extension_of(job.output_name) or "mp4").lower()
            arguments.extend(["-f", "bv*+ba/b", "--merge-output-format", target_ext])
        arguments.append(job.url)
        return self._command_factory(arguments)

    def _staged_file(self, job: DownloadJob) -> Path:
        assert job.work_dir is not None
        if not job.work_dir.is_dir():
            raise EngineError(
                "E_IO",
                "The source finished without producing a file.",
                retryable=True,
            )
        produced = [
            entry
            for entry in job.work_dir.iterdir()
            if entry.is_file()
            and not entry.name.startswith(".")
            and ".part" not in entry.name
            and not entry.name.endswith(".ytdl")
        ]
        if not produced:
            raise EngineError(
                "E_IO",
                "The source finished without producing a file.",
                retryable=True,
            )
        file = max(produced, key=lambda entry: entry.stat().st_size)
        if file.stat().st_size == 0:
            raise EngineError(
                "E_IO",
                "The source produced an empty file.",
                retryable=True,
            )
        return file

    def _finalize(self, job: DownloadJob) -> Path:
        assert job.work_dir is not None
        assert job.target is not None
        source = self._staged_file(job)
        paths.fsync_file(source)

        if job.convert_to:
            extension = paths.extension_of(job.target.name) or job.convert_to
            converted = paths.ensure_within(job.work_dir, job.work_dir / f"converted.{extension}")
            paths.remove_quietly(converted)
            try:
                self._converter(source, converted, job.convert_to)
            except Exception:
                # Conversion failures must not produce a partial final file.
                # The source is still intact; only the staged output is dropped.
                paths.remove_quietly(converted)
                raise
            paths.remove_quietly(source)
            source = converted
            paths.fsync_file(source)

        final = paths.unique_target(job.output_dir, job.target.name)
        try:
            os.replace(source, final)
        except OSError as error:
            paths.remove_quietly(source)
            raise EngineError(
                "E_IO",
                "The finished file could not be moved into place.",
                retryable=True,
                detail=str(error),
            ) from error
        return final

    def _emit_progress(self, job: DownloadJob, line: str) -> None:
        parsed = _parse_progress(line)
        if parsed is None:
            return
        now = time.monotonic()
        if now - job.last_emit < 0.25:
            return
        job.last_emit = now
        params = {"jobId": job.job_id, **parsed}
        self._notify("job.progress", params)

    def _fail(self, job: DownloadJob, error: EngineError) -> None:
        if job.work_dir is not None:
            paths.remove_tree(job.work_dir)
        self._notify(
            "job.failed",
            {
                "jobId": job.job_id,
                "code": error.code,
                "message": error.message,
                "retryable": error.retryable,
            },
        )
        self._forget(job.job_id)

    def _forget(self, job_id: str) -> None:
        with self._lock:
            self._jobs.pop(job_id, None)

    # The protocol allowlist includes these methods for later sprints. They are
    # wired now so the engine never rejects a documented method as unknown.
    def convert(self, params: dict) -> dict:
        input_path = _absolute_file(params, "inputPath")
        output_dir = _directory(params, "outputDir")
        target = _required_string(params, "target")
        extension = "".join(char for char in target.lower() if char.isalnum())[:8] or "m4a"
        output = paths.unique_target(output_dir, f"{input_path.stem}.{extension}")
        self._converter(input_path, output, target)
        return {"accepted": True}

    def thumbnail(self, params: dict) -> dict:
        input_path = _absolute_file(params, "inputPath")
        output_path = _absolute_path(params, "outputPath")
        output_path.parent.mkdir(parents=True, exist_ok=True)
        try:
            at = max(0.0, float(params.get("atSec", 0)))
        except (TypeError, ValueError):
            at = 0.0
        self._thumbnailer(input_path, output_path, at_sec=at)
        return {"path": str(output_path)}


def _parse_progress(line: str) -> dict | None:
    tokens = line[len(_PROGRESS_PREFIX) :].split()
    if len(tokens) < 5:
        return None
    downloaded, total, total_estimate, speed, eta = tokens[:5]
    downloaded_bytes = _number(downloaded)
    total_bytes = _number(total) or _number(total_estimate)
    if downloaded_bytes is None:
        return None

    percent = None
    if total_bytes:
        percent = round(min(100.0, downloaded_bytes / total_bytes * 100.0), 1)

    return {
        "percent": percent if percent is not None else 0.0,
        "speedBps": _number(speed),
        "etaSec": _number(eta),
        "downloadedBytes": downloaded_bytes,
        "totalBytes": total_bytes,
    }


def _number(value: Any) -> int | None:
    if value in (None, "", "NA", "N/A", "None"):
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    if parsed < 0:
        return None
    return int(parsed)


def _required_string(params: dict, key: str) -> str:
    value = params.get(key)
    if not isinstance(value, str) or not value.strip():
        raise EngineError("E_INTERNAL", f"Missing required parameter: {key}", retryable=False)
    return value.strip()


def _optional_string(params: dict, key: str) -> str | None:
    value = params.get(key)
    if value is None:
        return None
    if not isinstance(value, str):
        raise EngineError("E_INTERNAL", f"Parameter {key} must be a string.", retryable=False)
    value = value.strip()
    return value or None


def _compatible_audio(target_ext: str) -> str:
    """Picks an audio stream that muxes cleanly into the target container."""
    ext = target_ext.lower().lstrip(".")
    if ext == "mp4":
        return "bestaudio[ext=m4a]/bestaudio"
    if ext == "webm":
        return "bestaudio[ext=webm]/bestaudio"
    return "bestaudio"


def _directory(params: dict, key: str) -> Path:
    raw = _required_string(params, key)
    try:
        return paths.assert_directory(raw, key)
    except ValueError as error:
        raise EngineError("E_PATH_INVALID", str(error), retryable=False) from error


def _absolute_path(params: dict, key: str) -> Path:
    raw = _required_string(params, key)
    try:
        candidate = Path(raw)
    except ValueError as error:
        raise EngineError("E_PATH_INVALID", f"{key} is not a valid path.", retryable=False) from error
    if not candidate.is_absolute():
        raise EngineError("E_PATH_INVALID", f"{key} must be absolute.", retryable=False)
    return candidate


def _absolute_file(params: dict, key: str) -> Path:
    candidate = _absolute_path(params, key)
    if not candidate.is_file():
        raise EngineError("E_NOT_FOUND", "That media file is missing.", retryable=False)
    return candidate


def _terminate(process: subprocess.Popen | None) -> None:
    if process is None or process.poll() is not None:
        return
    try:
        if os.name == "nt":
            process.terminate()
        else:
            os.killpg(os.getpgid(process.pid), signal.SIGTERM)
    except (OSError, ProcessLookupError):
        try:
            process.terminate()
        except OSError:
            return
    try:
        process.wait(timeout=5)
        return
    except subprocess.TimeoutExpired:
        pass
    try:
        if os.name == "nt":
            process.kill()
        else:
            os.killpg(os.getpgid(process.pid), signal.SIGKILL)
    except (OSError, ProcessLookupError):
        try:
            process.kill()
        except OSError:
            return
