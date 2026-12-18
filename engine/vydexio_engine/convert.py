"""FFmpeg wrapper for audio conversion and thumbnail extraction.

All commands are built from explicit argument lists. No shell is involved, and
every output is staged under a hidden sibling file then atomically renamed so a
failed FFmpeg run never leaves a partial destination behind.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path
from typing import Callable

from . import paths
from .errors import EngineError

Run = Callable[..., subprocess.CompletedProcess[str]]

_CODECS = {
    "m4a": ("aac", ["-b:a", "256k"]),
    "aac": ("aac", ["-b:a", "256k"]),
    "mp3": ("libmp3lame", ["-b:a", "320k"]),
    "opus": ("libopus", ["-b:a", "160k"]),
    "flac": ("flac", []),
}

# Only codecs available in the LGPL-compatible matrix are used. Image encoders
# are built into FFmpeg; no GPL video encoder is required for thumbnails.
_IMAGE_CODECS = {
    ".jpg": "mjpeg",
    ".jpeg": "mjpeg",
    ".png": "png",
}


def ffmpeg_path() -> str:
    configured = os.environ.get("VYDEXIO_FFMPEG")
    if configured:
        return configured
    found = shutil.which("ffmpeg")
    if not found:
        raise EngineError(
            "E_FFMPEG",
            "FFmpeg is not available in this build.",
            retryable=False,
        )
    return found


def convert_audio(
    source: Path,
    destination: Path,
    container: str,
    *,
    timeout: float = 600.0,
    run: Run = subprocess.run,
) -> None:
    """Converts `source` to `destination`; raises `EngineError` on failure."""

    target = container.lower().strip(".")
    codec = _CODECS.get(target)
    if codec is None:
        raise EngineError(
            "E_INTERNAL",
            "That audio target is not supported by the engine.",
            retryable=False,
        )

    executable = ffmpeg_path()
    codec_name, bitrate = codec
    staged = _staged_output(destination, fallback_suffix=".m4a")
    command = [
        executable,
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-i",
        str(source),
        "-vn",
        "-c:a",
        codec_name,
        *bitrate,
        str(staged),
    ]

    paths.remove_quietly(staged)
    try:
        _run_ffmpeg(command, timeout, run, "The audio could not be converted.")
        _require_output(staged, "The audio conversion produced no output.")
        os.replace(staged, destination)
    finally:
        # A successful rename removes the staged path; a failure removes the
        # partial file. Either way no orphan is left in the output directory.
        paths.remove_quietly(staged)


def thumbnail(
    source: Path,
    destination: Path,
    *,
    at_sec: float = 0.0,
    timeout: float = 600.0,
    run: Run = subprocess.run,
) -> None:
    """Extracts a video frame or embedded audio cover art into `destination`.

    `-map 0:v:0` selects the first video stream. For a normal video that is the
    frame at `at_sec`; for an audio file with an attached picture it is the
    cover art. Audio without cover art fails with `E_FFMPEG` instead of
    producing an empty file.
    """

    codec = _IMAGE_CODECS.get(destination.suffix.lower())
    if codec is None:
        raise EngineError(
            "E_INTERNAL",
            "That thumbnail format is not supported by the engine.",
            retryable=False,
        )

    executable = ffmpeg_path()
    try:
        position = max(0.0, float(at_sec))
    except (TypeError, ValueError):
        position = 0.0

    staged = _staged_output(destination, fallback_suffix=destination.suffix or ".jpg")
    command = [
        executable,
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-ss",
        f"{position:.3f}",
        "-i",
        str(source),
        "-map",
        "0:v:0",
        "-frames:v",
        "1",
        "-vf",
        "scale=640:-2",
        "-c:v",
        codec,
        str(staged),
    ]

    paths.remove_quietly(staged)
    try:
        _run_ffmpeg(command, timeout, run, "A thumbnail could not be created.")
        _require_output(staged, "Thumbnail extraction produced no output.")
        os.replace(staged, destination)
    finally:
        paths.remove_quietly(staged)


def _staged_output(destination: Path, *, fallback_suffix: str) -> Path:
    suffix = destination.suffix or fallback_suffix
    return destination.with_name(f".{destination.stem}.vydexio-tmp{suffix}")


def _run_ffmpeg(command: list[str], timeout: float, run: Run, failure: str) -> None:
    try:
        completed = run(
            command,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
    except subprocess.TimeoutExpired as error:
        raise EngineError(
            "E_FFMPEG",
            "FFmpeg took too long to finish.",
            retryable=True,
        ) from error
    except OSError as error:
        raise EngineError(
            "E_FFMPEG",
            "FFmpeg could not be started.",
            retryable=False,
            detail=str(error),
        ) from error

    if completed.returncode != 0:
        lines = (completed.stderr or "").strip().splitlines()
        raise EngineError(
            "E_FFMPEG",
            failure,
            retryable=True,
            detail=lines[-1] if lines else None,
        )


def _require_output(path: Path, message: str) -> None:
    if not path.is_file() or path.stat().st_size == 0:
        raise EngineError("E_FFMPEG", message, retryable=True)
