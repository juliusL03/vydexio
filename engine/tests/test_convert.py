from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

from vydexio_engine import convert
from vydexio_engine.errors import EngineError


class FakeCompleted:
    def __init__(self, returncode: int = 0, stderr: str = "") -> None:
        self.returncode = returncode
        self.stderr = stderr


def _accept(command: list[str], **_: object) -> FakeCompleted:
    staged = Path(command[-1])
    staged.parent.mkdir(parents=True, exist_ok=True)
    staged.write_bytes(b"output")
    return FakeCompleted()


def _staged_files(folder: Path) -> list[Path]:
    return [entry for entry in folder.iterdir() if ".vydexio-tmp" in entry.name]


def test_audio_codec_matrix_covers_the_sprint_targets() -> None:
    assert convert._CODECS["m4a"] == ("aac", ["-b:a", "256k"])
    assert convert._CODECS["mp3"] == ("libmp3lame", ["-b:a", "320k"])
    assert convert._CODECS["opus"] == ("libopus", ["-b:a", "160k"])
    assert convert._CODECS["flac"] == ("flac", [])


def test_convert_audio_uses_explicit_argv_and_an_atomic_output(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(convert, "ffmpeg_path", lambda: "/usr/bin/ffmpeg")
    source = tmp_path / "song.webm"
    source.write_bytes(b"source")
    destination = tmp_path / "song.mp3"
    commands: list[list[str]] = []

    def run(command: list[str], **_: object) -> FakeCompleted:
        commands.append(command)
        assert not destination.exists()
        return _accept(command)

    convert.convert_audio(source, destination, "mp3", run=run)

    staged = tmp_path / ".song.vydexio-tmp.mp3"
    assert commands == [
        [
            "/usr/bin/ffmpeg",
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            str(source),
            "-vn",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "320k",
            str(staged),
        ]
    ]
    assert destination.read_bytes() == b"output"
    assert _staged_files(tmp_path) == []


def test_flac_conversion_has_no_bitrate_argument(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(convert, "ffmpeg_path", lambda: "/usr/bin/ffmpeg")
    source = tmp_path / "song.m4a"
    source.write_bytes(b"source")
    destination = tmp_path / "song.flac"
    commands: list[list[str]] = []

    def run(command: list[str], **_: object) -> FakeCompleted:
        commands.append(command)
        return _accept(command)

    convert.convert_audio(source, destination, ".FLAC", run=run)

    assert commands[0][commands[0].index("-c:a") + 1] == "flac"
    assert "-b:a" not in commands[0]
    assert destination.read_bytes() == b"output"


@pytest.mark.parametrize("source_name", ["clip.mp4", "song.mp3"])
def test_thumbnail_reads_the_first_video_stream(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, source_name: str
) -> None:
    monkeypatch.setattr(convert, "ffmpeg_path", lambda: "/usr/bin/ffmpeg")
    source = tmp_path / source_name
    source.write_bytes(b"source")
    destination = tmp_path / "cover.jpg"
    commands: list[list[str]] = []

    def run(command: list[str], **_: object) -> FakeCompleted:
        commands.append(command)
        return _accept(command)

    convert.thumbnail(source, destination, at_sec=1.5, run=run)

    staged = tmp_path / ".cover.vydexio-tmp.jpg"
    assert commands == [
        [
            "/usr/bin/ffmpeg",
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-ss",
            "1.500",
            "-i",
            str(source),
            "-map",
            "0:v:0",
            "-frames:v",
            "1",
            "-vf",
            "scale=640:-2",
            "-c:v",
            "mjpeg",
            str(staged),
        ]
    ]
    assert destination.read_bytes() == b"output"
    assert _staged_files(tmp_path) == []


def test_conversion_failure_keeps_source_and_removes_partial_output(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(convert, "ffmpeg_path", lambda: "/usr/bin/ffmpeg")
    source = tmp_path / "song.webm"
    source.write_bytes(b"source")
    destination = tmp_path / "song.mp3"

    def failing(command: list[str], **_: object) -> FakeCompleted:
        Path(command[-1]).write_bytes(b"partial")
        return FakeCompleted(returncode=1, stderr="encoder failed")

    with pytest.raises(EngineError) as caught:
        convert.convert_audio(source, destination, "mp3", run=failing)

    assert caught.value.code == "E_FFMPEG"
    assert source.read_bytes() == b"source"
    assert not destination.exists()
    assert _staged_files(tmp_path) == []


def test_thumbnail_failure_removes_partial_output(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(convert, "ffmpeg_path", lambda: "/usr/bin/ffmpeg")
    source = tmp_path / "song.mp3"
    source.write_bytes(b"source")
    destination = tmp_path / "cover.jpg"

    def failing(command: list[str], **_: object) -> FakeCompleted:
        Path(command[-1]).write_bytes(b"partial")
        return FakeCompleted(returncode=1)

    with pytest.raises(EngineError) as caught:
        convert.thumbnail(source, destination, run=failing)

    assert caught.value.code == "E_FFMPEG"
    assert not destination.exists()
    assert _staged_files(tmp_path) == []


def test_missing_ffmpeg_raises_e_ffmpeg(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("VYDEXIO_FFMPEG", raising=False)
    monkeypatch.setattr(convert.shutil, "which", lambda name: None)

    with pytest.raises(EngineError) as caught:
        convert.ffmpeg_path()

    assert caught.value.code == "E_FFMPEG"
    assert caught.value.retryable is False


@pytest.mark.parametrize(
    "failure",
    [
        OSError("bad executable"),
        subprocess.TimeoutExpired(["ffmpeg"], 1),
    ],
)
def test_ffmpeg_process_failures_are_e_ffmpeg(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, failure: Exception
) -> None:
    monkeypatch.setattr(convert, "ffmpeg_path", lambda: "/usr/bin/ffmpeg")
    source = tmp_path / "song.webm"
    source.write_bytes(b"source")

    def run(_: list[str], **__: object) -> FakeCompleted:
        raise failure  # type: ignore[misc]

    with pytest.raises(EngineError) as caught:
        convert.convert_audio(source, tmp_path / "song.mp3", "mp3", run=run)

    assert caught.value.code == "E_FFMPEG"


def test_unsupported_target_is_rejected_before_running_ffmpeg(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(convert, "ffmpeg_path", lambda: "/usr/bin/ffmpeg")
    source = tmp_path / "song.webm"
    source.write_bytes(b"source")

    def fail_if_called(_: list[str], **__: object) -> FakeCompleted:
        raise AssertionError("FFmpeg must not run for an unsupported target")

    with pytest.raises(EngineError) as caught:
        convert.convert_audio(source, tmp_path / "song.aiff", "aiff", run=fail_if_called)

    assert caught.value.code == "E_INTERNAL"
