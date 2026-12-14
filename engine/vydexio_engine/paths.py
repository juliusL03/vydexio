"""Filename sanitizing and path containment.

Rust sanitizes before dispatch; the engine sanitizes again because a future
caller bug must not become an arbitrary-write bug. Everything the engine writes
stays inside the `outputDir`/`tempDir` it was given.
"""

from __future__ import annotations

import os
import re
import shutil
import unicodedata
from pathlib import Path

MAX_STEM = 120
_ALNUM_EXT = re.compile(r"^[A-Za-z0-9]{1,8}$")
_RESERVED = {
    "con",
    "prn",
    "aux",
    "nul",
    *(f"com{index}" for index in range(0, 10)),
    *(f"lpt{index}" for index in range(0, 10)),
}
_INVALID = set('/\\:*?"<>|')
_CONTROL = {chr(code) for code in range(0, 32)} | {chr(127)}


def sanitize_component(raw: str) -> str:
    """Returns a single safe path component (never empty for non-empty input)."""

    normalized = unicodedata.normalize("NFC", raw or "")
    cleaned: list[str] = []
    previous_space = False

    for char in normalized:
        if char in _INVALID or char in _CONTROL:
            mapped = " "
        else:
            mapped = char
        if mapped == " ":
            if cleaned and not previous_space:
                cleaned.append(" ")
                previous_space = True
        else:
            cleaned.append(mapped)
            previous_space = False

    value = "".join(cleaned).strip().rstrip(".").strip()
    value = value[:MAX_STEM].rstrip()
    if value.lower() in _RESERVED:
        value = f"{value} file"
    return value


def extension_of(name: str) -> str | None:
    if "." not in name:
        return None
    extension = name.rsplit(".", 1)[1].strip().lower()
    return extension if _ALNUM_EXT.match(extension) else None


def sanitize_output_name(raw: str, fallback: str = "Untitled download.mp4") -> str:
    """Returns `<safe stem>.<safe extension>` or the fallback."""

    name = (raw or "").strip()
    extension = extension_of(name)
    stem = name.rsplit(".", 1)[0] if extension else name
    safe_stem = sanitize_component(stem)
    if not safe_stem:
        return fallback
    safe_extension = extension or extension_of(fallback) or "mp4"
    return f"{safe_stem}.{safe_extension}"


def assert_directory(path: str, label: str) -> Path:
    if not path:
        raise ValueError(f"{label} is required.")
    candidate = Path(path)
    if not candidate.is_absolute():
        raise ValueError(f"{label} must be absolute.")
    if not candidate.is_dir():
        raise ValueError(f"{label} is not a directory.")
    return candidate.resolve()


def ensure_within(base: Path, candidate: Path) -> Path:
    """Resolves symlinks and rejects anything outside `base`."""

    resolved_base = base.resolve()
    resolved_candidate = candidate.resolve(strict=False)
    try:
        resolved_candidate.relative_to(resolved_base)
    except ValueError as error:
        raise ValueError("The target path escapes the approved folder.") from error
    return resolved_candidate


def unique_target(directory: Path, name: str) -> Path:
    """Collision policy: `name.ext`, then `name (2).ext` … never overwrite."""

    candidate = ensure_within(directory, directory / name)
    if not candidate.exists():
        return candidate

    extension = extension_of(name)
    stem = name.rsplit(".", 1)[0] if extension else name
    suffix = f".{extension}" if extension else ""
    for index in range(2, 1000):
        alternative = ensure_within(directory, directory / f"{stem} ({index}){suffix}")
        if not alternative.exists():
            return alternative
    raise ValueError("No free filename was available in the destination folder.")


WORK_DIR_PREFIX = ".vydexio-"


def work_dir(directory: Path, job_id: str) -> Path:
    """Hidden per-job staging directory inside the destination folder.

    yt-dlp owns the contents (it needs `%(ext)s` to pick the container and to
    merge later), but the directory itself is ours: it was chosen over a
    `<job>.part` filename because yt-dlp's HTTP downloader strips a trailing
    `.part` from the output template. Keeping the work directory beside the
    final file guarantees the last rename stays on one filesystem.
    """

    safe_id = re.sub(r"[^A-Za-z0-9_-]", "", job_id)[:64] or "download"
    return ensure_within(directory, directory / f"{WORK_DIR_PREFIX}{safe_id}")


def remove_tree(path: Path) -> None:
    try:
        shutil.rmtree(path)
    except FileNotFoundError:
        return
    except OSError:
        return


def with_extension(name: str, extension: str) -> str:
    safe_extension = (
        "".join(char for char in extension.lower().strip(".") if char.isalnum())[:8] or "mp4"
    )
    stem = name.rsplit(".", 1)[0] if extension_of(name) else name
    return f"{stem}.{safe_extension}"


def remove_quietly(path: Path) -> None:
    try:
        path.unlink()
    except FileNotFoundError:
        return
    except OSError:
        return


def fsync_file(path: Path) -> None:
    """Best-effort durability before the atomic rename."""

    try:
        descriptor = os.open(path, os.O_RDONLY)
    except OSError:
        return
    try:
        os.fsync(descriptor)
    except OSError:
        return
    finally:
        os.close(descriptor)
