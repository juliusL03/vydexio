from __future__ import annotations

import json
from types import SimpleNamespace

import pytest

from vydexio_engine import policy, probe


@pytest.fixture(autouse=True)
def no_dns(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(policy, "_resolve", lambda host, port: [])


def _completed(returncode: int, stdout: str = "", stderr: str = "") -> SimpleNamespace:
    return SimpleNamespace(returncode=returncode, stdout=stdout, stderr=stderr)


def _runner(result: SimpleNamespace) -> probe.ProbeRunner:
    return probe.ProbeRunner(
        command_factory=lambda args: ["engine", *args],
        run=lambda *args, **kwargs: result,
    )


def test_normalizes_video_formats_and_audio_targets() -> None:
    info = {
        "title": "Alpine escape",
        "extractor_key": "Generic",
        "webpage_url": "https://media.example.org/alpine-escape.mp4",
        "duration": 272,
        "thumbnail": "https://cdn.example.org/thumb.jpg",
        "formats": [
            {
                "format_id": "v-1080",
                "ext": "mp4",
                "vcodec": "avc1.640028",
                "acodec": "mp4a.40.2",
                "width": 1920,
                "height": 1080,
                "fps": 30,
                "tbr": 8000,
                "filesize": 248_000_000,
                "url": "https://cdn/a.mp4",
            },
            {
                "format_id": "v-720",
                "ext": "mp4",
                "vcodec": "avc1.4d401f",
                "acodec": "mp4a.40.2",
                "width": 1280,
                "height": 720,
                "tbr": 4500,
                "url": "https://cdn/b.mp4",
            },
            {
                "format_id": "audio",
                "ext": "m4a",
                "vcodec": "none",
                "acodec": "mp4a.40.2",
                "abr": 128,
                "url": "https://cdn/audio.m4a",
            },
        ],
    }

    result = probe.normalize(info, "https://media.example.org/alpine-escape.mp4")

    assert result["state"] == "ok"
    assert result["mediaKind"] == "video"
    assert result["title"] == "Alpine escape"
    assert result["sourceSite"] == "media.example.org"
    assert result["durationSec"] == 272
    assert [item["id"] for item in result["formats"]] == ["v-1080", "v-720"]
    assert result["formats"][0]["label"] == "1080p · MP4 · H.264"
    assert result["formats"][0]["sizeBytes"] == 248_000_000
    assert result["formats"][0]["estimateOnly"] is False
    assert result["formats"][1]["estimateOnly"] is True
    assert result["formats"][1]["sizeBytes"] == 153_000_000
    assert [target["id"] for target in result["audioTargets"]] == [
        "original",
        "m4a-256",
        "mp3-320",
        "opus-160",
        "flac",
    ]
    assert result["audioTargets"][0]["label"] == "Original audio · AAC · 128 kbps"


def test_normalizes_a_direct_media_file() -> None:
    info = {
        "title": "Ocean currents",
        "ext": "mp4",
        "vcodec": "h264",
        "acodec": "aac",
        "width": 1920,
        "height": 1080,
        "filesize": 123_456_789,
        "webpage_url": "https://media.example.org/ocean.mp4",
    }

    result = probe.normalize(info, "https://media.example.org/ocean.mp4")

    assert result["state"] == "ok"
    assert result["formats"][0]["id"] == "original"
    assert result["formats"][0]["label"] == "1080p · MP4 · H.264"
    assert result["formats"][0]["sizeBytes"] == 123_456_789
    assert result["audioTargets"][0]["container"] == "m4a"


def test_video_only_format_label_does_not_promise_silence() -> None:
    info = {
        "title": "Silent source row",
        "extractor_key": "Generic",
        "webpage_url": "https://media.example.org/silent.mp4",
        "duration": 60,
        "formats": [
            {
                "format_id": "v-1080",
                "ext": "mp4",
                "vcodec": "avc1.640028",
                "acodec": "none",
                "width": 1920,
                "height": 1080,
                "tbr": 8000,
                "url": "https://cdn/video.mp4",
            },
            {
                "format_id": "audio",
                "ext": "m4a",
                "vcodec": "none",
                "acodec": "mp4a.40.2",
                "abr": 128,
                "url": "https://cdn/audio.m4a",
            },
        ],
    }

    result = probe.normalize(info, "https://media.example.org/silent.mp4")

    video = result["formats"][0]
    assert video["hasAudio"] is False
    assert video["label"] == "1080p · MP4 · H.264"
    assert "no audio" not in video["label"].lower()


def test_audio_only_source_reports_audio_kind() -> None:
    info = {
        "title": "Designing with sound",
        "ext": "mp3",
        "vcodec": "none",
        "acodec": "mp3",
        "abr": 128,
        "duration": 213,
        "formats": [
            {
                "format_id": "audio",
                "ext": "mp3",
                "vcodec": "none",
                "acodec": "mp3",
                "abr": 128,
                "url": "https://cdn/audio.mp3",
            }
        ],
    }

    result = probe.normalize(info, "https://media.example.org/designing.mp3")

    assert result["mediaKind"] == "audio"
    assert result["formats"] == []
    assert result["audioTargets"][0]["container"] == "mp3"


def test_no_media_is_unsupported() -> None:
    result = probe.normalize(
        {"title": "Nothing", "extractor_key": "Generic"},
        "https://media.example.org/page",
    )
    assert result == {"state": "unsupported", "sourceSite": "media.example.org"}


def test_probe_runner_returns_metadata_on_success() -> None:
    info = {
        "title": "Direct",
        "ext": "mp4",
        "height": 720,
        "vcodec": "h264",
        "acodec": "aac",
        "url": "https://media.example.org/direct.mp4",
    }
    runner = _runner(_completed(0, stdout=json.dumps(info)))
    result = runner.probe("https://media.example.org/direct.mp4")
    assert result["state"] == "ok"
    assert result["formats"][0]["label"] == "720p · MP4 · H.264"


def test_probe_runner_reports_a_refusal() -> None:
    runner = _runner(_completed(1, stderr="ERROR: This video is DRM protected"))
    result = runner.probe("https://media.example.org/protected.mp4")
    assert result == {
        "state": "restricted",
        "reason": "drm",
        "sourceSite": "media.example.org",
    }


def test_probe_runner_raises_a_network_error() -> None:
    runner = _runner(_completed(1, stderr="ERROR: Connection reset by peer"))
    with pytest.raises(Exception) as captured:
        runner.probe("https://media.example.org/direct.mp4")
    assert getattr(captured.value, "code", None) == "E_NETWORK"
