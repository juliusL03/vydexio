"""FFmpeg wrapper for audio extraction and re-encoding."""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

from .errors import EngineError

_CODECS = {
    "m4a": ("aac", ["-b:a", "256k"]),
    "aac": ("aac", ["-b:a", "256k"]),
    "mp3": ("libmp3lame", ["-b:a", "320k"]),
    "opus": ("libopus", ["-b:a", "160k"]),
    "flac": ("flac", []),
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
    run: object = subprocess.run,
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
        str(destination),
    ]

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
            "The audio conversion took too long.",
            retryable=True,
        ) from error
    except OSError as error:
        raise EngineError(
            "E_FFMPEG",
            "The audio conversion could not start.",
            retryable=False,
            detail=str(error),
        ) from error

    if completed.returncode != 0:
        detail = (completed.stderr or "").strip().splitlines()
        raise EngineError(
            "E_FFMPEG",
            "The audio could not be converted.",
            retryable=True,
            detail=detail[-1] if detail else None,
        )

    if not destination.exists() or destination.stat().st_size == 0:
        raise EngineError(
            "E_FFMPEG",
            "The audio conversion produced no output.",
            retryable=True,
        )
