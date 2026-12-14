"""Metadata probing and format normalization.

The engine reports facts and refusal reasons only. It never fabricates a format
list: if the source exposes no usable media, the result is `unsupported`.
"""

from __future__ import annotations

import json
import subprocess
from dataclasses import dataclass
from typing import Any

from . import policy
from .errors import EngineError
from .ytdlp import child_command

_AUDIO_EXTENSIONS = {"mp3", "m4a", "aac", "flac", "opus", "ogg", "oga", "wav", "weba"}
_IGNORED_EXTENSIONS = {"mhtml", "jpg", "jpeg", "png", "webp", "gif", "json"}
_CODEC_LABELS = {
    "avc1": "H.264",
    "avc3": "H.264",
    "h264": "H.264",
    "hev1": "H.265",
    "hvc1": "H.265",
    "h265": "H.265",
    "vp9": "VP9",
    "vp09": "VP9",
    "av01": "AV1",
    "aac": "AAC",
    "mp4a": "AAC",
    "mp3": "MP3",
    "opus": "Opus",
    "flac": "FLAC",
    "vorbis": "Vorbis",
}
_AUDIO_TARGETS = (
    {
        "id": "m4a-256",
        "label": "M4A · 256 kbps · compressed",
        "container": "m4a",
        "codec": "AAC",
        "bitrateKbps": 256,
        "note": "Re-encodes the original audio.",
    },
    {
        "id": "mp3-320",
        "label": "MP3 · 320 kbps · compressed",
        "container": "mp3",
        "codec": "MP3",
        "bitrateKbps": 320,
        "note": "Lossy → lossy re-encode.",
    },
    {
        "id": "opus-160",
        "label": "Opus · 160 kbps · compressed",
        "container": "opus",
        "codec": "Opus",
        "bitrateKbps": 160,
        "note": "Lossy → lossy re-encode.",
    },
    {
        "id": "flac",
        "label": "FLAC · lossless",
        "container": "flac",
        "codec": "FLAC",
        "note": "Lossless conversion creates a larger file.",
    },
)


@dataclass(slots=True)
class ProbeRunner:
    timeout: float = 120.0
    command_factory: Any = child_command
    run: Any = subprocess.run

    def probe(self, url: str) -> dict:
        policy.assert_supported_url(url)
        command = self.command_factory(
            [
                "--dump-single-json",
                "--skip-download",
                "--no-playlist",
                "--no-warnings",
                "--no-progress",
                "--no-colors",
                "--no-call-home",
                url,
            ]
        )
        try:
            completed = self.run(
                command,
                capture_output=True,
                text=True,
                timeout=self.timeout,
                check=False,
            )
        except subprocess.TimeoutExpired as error:
            raise EngineError(
                "E_TIMEOUT",
                "The source took too long to answer.",
                retryable=True,
            ) from error
        except OSError as error:
            raise EngineError(
                "E_ENGINE_UNAVAILABLE",
                "The media engine could not start.",
                retryable=True,
                detail=str(error),
            ) from error

        if completed.returncode != 0:
            return _failure_from_output(completed.stderr or completed.stdout or "", url)

        try:
            info = json.loads(completed.stdout)
        except json.JSONDecodeError as error:
            raise EngineError(
                "E_INTERNAL",
                "The source returned unreadable media information.",
                retryable=True,
                detail=str(error),
            ) from error

        return normalize(info, url)


def _failure_from_output(text: str, url: str) -> dict:
    host = _host_label(url)
    refusal = policy.refusal_from_text(text)
    if refusal is not None:
        result: dict[str, Any] = {"state": refusal.state}
        if refusal.reason:
            result["reason"] = refusal.reason
        if host:
            result["sourceSite"] = host
        return result
    raise policy.error_from_text(text)


def _host_label(url: str) -> str | None:
    from urllib.parse import urlsplit

    host = urlsplit(url).hostname
    return host or None


def normalize(info: dict, url: str) -> dict:
    """Converts a yt-dlp info dict into the IPC `AnalyzeResult` shape."""

    if not isinstance(info, dict):
        return {"state": "unsupported", "sourceSite": _host_label(url)}

    if info.get("_type") == "playlist" and info.get("entries"):
        first = info["entries"][0]
        if isinstance(first, dict):
            info = first

    duration = _positive_float(info.get("duration"))
    formats = _video_formats(info, duration)
    audio_targets = _audio_targets(info)

    media_kind = "video" if formats else "audio" if audio_targets else "video"
    if not formats and not audio_targets:
        return {"state": "unsupported", "sourceSite": _source_site(info, url)}

    return {
        "state": "ok",
        "mediaKind": media_kind,
        "title": _title(info, url),
        "sourceSite": _source_site(info, url) or "",
        "durationSec": duration,
        "thumbnailUrl": _thumbnail(info),
        "formats": formats,
        "audioTargets": audio_targets,
        "canonicalUrl": _canonical(info, url),
    }


def _title(info: dict, url: str) -> str:
    title = info.get("title")
    if isinstance(title, str) and title.strip():
        return title.strip()
    return _host_label(url) or "Untitled download"


def _source_site(info: dict, url: str) -> str | None:
    extractor = info.get("extractor_key") or info.get("extractor")
    if isinstance(extractor, str) and extractor and extractor.lower() != "generic":
        return extractor
    return _host_label(url)


def _canonical(info: dict, url: str) -> str:
    for key in ("webpage_url", "original_url"):
        value = info.get(key)
        if isinstance(value, str) and value.startswith(("http://", "https://")):
            return value
    return url


def _thumbnail(info: dict) -> str | None:
    value = info.get("thumbnail")
    if isinstance(value, str) and value.startswith(("http://", "https://")):
        return value
    thumbnails = info.get("thumbnails")
    if isinstance(thumbnails, list):
        for candidate in reversed(thumbnails):
            if isinstance(candidate, dict):
                candidate_url = candidate.get("url")
                if isinstance(candidate_url, str) and candidate_url.startswith(
                    ("http://", "https://")
                ):
                    return candidate_url
    return None


def _video_formats(info: dict, duration: float | None) -> list[dict]:
    raw_formats = info.get("formats")
    candidates: list[dict] = []
    seen: set[tuple] = set()

    if isinstance(raw_formats, list):
        for raw in raw_formats:
            if not isinstance(raw, dict):
                continue
            extension = str(raw.get("ext") or "").lower()
            protocol = str(raw.get("protocol") or "").lower()
            video_codec = str(raw.get("vcodec") or "")
            if extension in _IGNORED_EXTENSIONS:
                continue
            if protocol in ("mhtml", "images"):
                continue
            if video_codec == "none":
                continue
            if str(raw.get("format_note") or "").lower().find("storyboard") >= 0:
                continue
            if not raw.get("url") and not raw.get("format_id"):
                continue

            key = (
                raw.get("format_id"),
                raw.get("height"),
                extension,
                video_codec,
                bool(str(raw.get("acodec") or "none") != "none"),
            )
            if key in seen:
                continue
            seen.add(key)
            candidates.append(raw)

    formats = [_format_from_raw(raw, duration) for raw in candidates]
    formats = [item for item in formats if item is not None]

    if not formats:
        synthesized = _format_from_info(info, duration)
        if synthesized is not None:
            formats = [synthesized]

    # Best-first, but keep progressive formats ahead of video-only ones at the
    # same resolution so the UI never has to guess.
    formats.sort(
        key=lambda item: (
            item.get("height") or 0,
            item.get("bitrateKbps") or 0,
            1 if item.get("hasAudio") else 0,
        ),
        reverse=True,
    )
    return formats[:20]


def _format_from_raw(raw: dict, duration: float | None) -> dict | None:
    extension = str(raw.get("ext") or "").lower()
    if not extension:
        return None
    height = _positive_int(raw.get("height"))
    width = _positive_int(raw.get("width"))
    video_codec = str(raw.get("vcodec") or "")
    audio_codec = str(raw.get("acodec") or "none")
    has_audio = audio_codec not in ("", "none")
    if not height and not width and not has_audio:
        return None

    size = _size_of(raw)
    estimate_only = False
    if size is None:
        size = _estimated_size(raw, duration)
        estimate_only = size is not None

    bitrate = _positive_int(raw.get("tbr") or raw.get("vbr"))
    label = _video_label(height, extension, video_codec, has_audio)
    return {
        "id": str(raw.get("format_id") or "original"),
        "label": label,
        "container": extension,
        "width": width,
        "height": height,
        "fps": _positive_float(raw.get("fps")),
        "bitrateKbps": bitrate,
        "sizeBytes": size,
        "hasAudio": has_audio,
        "estimateOnly": estimate_only,
    }


def _format_from_info(info: dict, duration: float | None) -> dict | None:
    extension = str(info.get("ext") or "").lower()
    if extension not in _AUDIO_EXTENSIONS and extension not in {
        "mp4",
        "webm",
        "mov",
        "mkv",
        "avi",
        "flv",
    }:
        return None
    height = _positive_int(info.get("height"))
    width = _positive_int(info.get("width"))
    video_codec = str(info.get("vcodec") or "")
    audio_codec = str(info.get("acodec") or "none")
    has_audio = audio_codec not in ("", "none")
    if extension in _AUDIO_EXTENSIONS and not height:
        return None

    size = _size_of(info)
    estimate_only = False
    if size is None:
        size = _estimated_size(info, duration)
        estimate_only = size is not None

    return {
        "id": "original",
        "label": _video_label(height, extension, video_codec, has_audio),
        "container": extension,
        "width": width,
        "height": height,
        "fps": _positive_float(info.get("fps")),
        "bitrateKbps": _positive_int(info.get("tbr")),
        "sizeBytes": size,
        "hasAudio": has_audio,
        "estimateOnly": estimate_only,
    }


def _video_label(height: int | None, extension: str, video_codec: str, has_audio: bool) -> str:
    resolution = f"{height}p" if height else "Original"
    container = extension.upper() if extension else "FILE"
    codec = _codec_label(video_codec)
    parts = [resolution, container]
    if codec:
        parts.append(codec)
    if not has_audio:
        parts.append("no audio")
    return " · ".join(parts)


def _codec_label(codec: str) -> str | None:
    lowered = codec.lower()
    if not lowered or lowered == "none":
        return None
    for prefix, label in _CODEC_LABELS.items():
        if lowered.startswith(prefix):
            return label
    return codec.split(".", 1)[0].upper()


def _audio_targets(info: dict) -> list[dict]:
    best = _best_audio(info)
    if best is None:
        return []

    extension = str(best.get("ext") or info.get("ext") or "m4a").lower()
    container = extension if extension in _AUDIO_EXTENSIONS else "m4a"
    if container == "weba":
        container = "opus"
    codec = _codec_label(str(best.get("acodec") or info.get("acodec") or "")) or "Audio"
    bitrate = _positive_int(best.get("abr") or best.get("tbr"))

    original_label = f"Original audio · {codec}"
    if bitrate:
        original_label += f" · {bitrate} kbps"

    targets: list[dict] = [
        {
            "id": "original",
            "label": original_label,
            "container": container,
            "codec": codec,
            "bitrateKbps": bitrate,
        }
    ]
    targets.extend(dict(target) for target in _AUDIO_TARGETS)
    return targets


def _best_audio(info: dict) -> dict | None:
    formats = info.get("formats")
    best: dict | None = None
    best_score: tuple[int, float] = (-1, -1.0)
    if isinstance(formats, list):
        for raw in formats:
            if not isinstance(raw, dict):
                continue
            codec = str(raw.get("acodec") or "none")
            if codec in ("", "none"):
                continue
            if str(raw.get("ext") or "").lower() in _IGNORED_EXTENSIONS:
                continue
            # Prefer audio-only streams so a muxed video's high total bitrate
            # never masquerades as the source's audio quality.
            audio_only = 1 if str(raw.get("vcodec") or "none") == "none" else 0
            score = (audio_only, float(raw.get("abr") or raw.get("tbr") or 0))
            if score > best_score:
                best = raw
                best_score = score

    if best is not None:
        return best

    codec = str(info.get("acodec") or "none")
    if codec not in ("", "none"):
        return info
    return None


def _size_of(raw: dict) -> int | None:
    for key in ("filesize", "filesize_approx"):
        value = _positive_int(raw.get(key))
        if value:
            return value
    return None


def _estimated_size(raw: dict, duration: float | None) -> int | None:
    bitrate = _positive_int(raw.get("tbr") or raw.get("vbr") or raw.get("abr"))
    if not bitrate or not duration:
        return None
    return int(bitrate * 1000 / 8 * duration)


def _positive_int(value: Any) -> int | None:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None


def _positive_float(value: Any) -> float | None:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed > 0 else None
