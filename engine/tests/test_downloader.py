from __future__ import annotations

import threading
from pathlib import Path
from typing import Iterable

import pytest

from vydexio_engine.downloader import DownloadManager, _parse_progress
from vydexio_engine.errors import EngineError


class _FakeStdout:
    def __init__(self, lines: Iterable[str]) -> None:
        self._lines = list(lines)

    def __enter__(self) -> "_FakeStdout":
        return self

    def __exit__(self, *args: object) -> None:
        return None

    def __iter__(self):
        return iter(self._lines)


class _FakeProcess:
    def __init__(self, command: list[str], *, returncode: int = 0, write: bool = True) -> None:
        self.returncode = returncode
        self.pid = 999_999
        self.stdout = _FakeStdout(
            [
                "VYDEXIO 52428800 104857600 NA 7340032 7\n",
                "[download] destination ready\n",
            ]
        )
        if write:
            template = Path(command[command.index("-o") + 1])
            staged = Path(str(template).replace("%(ext)s", "mp4"))
            staged.parent.mkdir(parents=True, exist_ok=True)
            staged.write_bytes(b"x" * 16)

    def wait(self, timeout: float | None = None) -> int:
        return self.returncode

    def poll(self) -> int:
        return self.returncode


def _manager(events: list[tuple[str, dict]], **kwargs: object) -> DownloadManager:
    return DownloadManager(
        lambda method, params: events.append((method, params)),
        command_factory=lambda args: ["engine", *args],
        **kwargs,
    )


def _params(tmp_path: Path, **overrides: object) -> dict:
    params = {
        "jobId": "job-1",
        "url": "https://media.example.org/film.mp4",
        "outputDir": str(tmp_path / "out"),
        "tempDir": str(tmp_path / "tmp"),
        "outputName": "Film.mp4",
        "formatId": "v-1080",
    }
    params.update(overrides)
    return params


def test_progress_parser_handles_missing_sizes() -> None:
    parsed = _parse_progress("VYDEXIO 1000 NA 2000 500 4")
    assert parsed == {
        "percent": 50.0,
        "speedBps": 500,
        "etaSec": 4,
        "downloadedBytes": 1000,
        "totalBytes": 2000,
    }
    assert _parse_progress("VYDEXIO NA NA NA NA NA") is None


def test_command_uses_explicit_argv_and_a_hidden_staging_dir(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([])
    job = manager._prepare(_params(tmp_path))
    command = manager._command(job)

    assert command[:1] == ["engine"]
    assert "--no-part" in command
    # Video formats may be video-only; merge compatible audio and force a playable container.
    assert (
        command[command.index("-f") + 1]
        == "v-1080[acodec!=none]/v-1080+bestaudio[ext=m4a]/bestaudio/best"
    )
    assert command[command.index("--merge-output-format") + 1] == "mp4"
    template = Path(command[command.index("-o") + 1])
    assert template == job.work_dir / "media.%(ext)s"
    assert template.parent.name == ".vydexio-job-1"
    assert command[-1] == "https://media.example.org/film.mp4"


def test_command_keeps_audio_format_selection_unchanged(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([])
    job = manager._prepare(
        _params(
            tmp_path,
            formatId="140",
            mediaKind="audio",
            outputName="Song.m4a",
        )
    )
    command = manager._command(job)

    assert command[command.index("-f") + 1] == "140"


def test_command_uses_bestaudio_for_audio_conversion(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([])
    job = manager._prepare(
        _params(
            tmp_path,
            formatId=None,
            mediaKind="audio",
            convertTo="mp3",
            outputName="Song.mp3",
        )
    )
    command = manager._command(job)

    assert command[command.index("-f") + 1] == "bestaudio/best"


def test_command_defaults_to_merged_video_audio_for_video_downloads(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([])
    job = manager._prepare(_params(tmp_path, formatId=None, mediaKind="video"))
    command = manager._command(job)

    assert command[command.index("-f") + 1] == "bv*+ba/b"
    assert command[command.index("--merge-output-format") + 1] == "mp4"


def test_command_picks_webm_compatible_audio_for_webm_output(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([])
    job = manager._prepare(
        _params(tmp_path, formatId="248", mediaKind="video", outputName="Clip.webm")
    )
    command = manager._command(job)

    assert (
        command[command.index("-f") + 1]
        == "248[acodec!=none]/248+bestaudio[ext=webm]/bestaudio/best"
    )
    assert command[command.index("--merge-output-format") + 1] == "webm"


def test_completion_moves_the_staged_file_into_place(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    events: list[tuple[str, dict]] = []
    manager = _manager(events, popen=lambda command, **kwargs: _FakeProcess(command))
    job = manager._prepare(_params(tmp_path))
    manager._run(job)

    final = tmp_path / "out" / "Film.mp4"
    assert final.read_bytes() == b"x" * 16
    assert not (tmp_path / "out" / ".vydexio-job-1").exists()
    assert any(method == "job.progress" for method, _ in events)
    completed = [params for method, params in events if method == "job.completed"]
    assert completed and completed[0]["path"] == str(final)
    assert completed[0]["sizeBytes"] == 16


def test_failed_download_removes_the_staging_dir(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    events: list[tuple[str, dict]] = []
    manager = _manager(
        events, popen=lambda command, **kwargs: _FakeProcess(command, returncode=1)
    )
    job = manager._prepare(_params(tmp_path))
    manager._run(job)

    assert not (tmp_path / "out" / ".vydexio-job-1").exists()
    assert not (tmp_path / "out" / "Film.mp4").exists()
    assert any(method == "job.failed" for method, _ in events)


def test_cancel_removes_the_staging_dir_and_joins(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([])
    job = manager._prepare(_params(tmp_path))
    assert job.work_dir is not None
    job.work_dir.mkdir()
    (job.work_dir / "media.mp4").write_bytes(b"partial")
    job.thread = threading.Thread(target=job.cancel_event.wait, daemon=True)
    job.thread.start()
    manager._jobs[job.job_id] = job

    manager.cancel(job.job_id, delete_partial=True)

    assert not job.work_dir.exists()
    assert job.job_id not in manager._jobs
    assert not job.thread.is_alive()


def test_cancel_keeps_the_staging_dir_when_requested(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([])
    job = manager._prepare(_params(tmp_path))
    assert job.work_dir is not None
    job.work_dir.mkdir()
    (job.work_dir / "media.mp4").write_bytes(b"partial")
    job.thread = threading.Thread(target=job.cancel_event.wait, daemon=True)
    job.thread.start()
    manager._jobs[job.job_id] = job

    manager.cancel(job.job_id, delete_partial=False)

    assert (job.work_dir / "media.mp4").exists()


def test_convert_dispatch_uses_the_injected_converter(tmp_path: Path) -> None:
    source = tmp_path / "song.m4a"
    source.write_bytes(b"source")
    (tmp_path / "out").mkdir()
    calls: list[tuple[Path, Path, str]] = []

    def converter(input_path: Path, output_path: Path, target: str) -> None:
        calls.append((input_path, output_path, target))
        output_path.write_bytes(b"converted")

    manager = _manager([], converter=converter)
    result = manager.convert(
        {
            "jobId": "job-1",
            "inputPath": str(source),
            "outputDir": str(tmp_path / "out"),
            "target": "mp3",
        }
    )

    assert result == {"accepted": True}
    assert calls == [(source, tmp_path / "out" / "song.mp3", "mp3")]
    assert source.read_bytes() == b"source"


def test_thumbnail_dispatch_uses_the_injected_thumbnailer(tmp_path: Path) -> None:
    source = tmp_path / "song.mp3"
    source.write_bytes(b"source")
    destination = tmp_path / "covers" / "song.jpg"
    calls: list[tuple[Path, Path, float]] = []

    def thumbnailer(input_path: Path, output_path: Path, *, at_sec: float) -> None:
        calls.append((input_path, output_path, at_sec))
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_bytes(b"jpg")

    manager = _manager([], thumbnailer=thumbnailer)
    result = manager.thumbnail(
        {
            "jobId": "job-1",
            "inputPath": str(source),
            "outputPath": str(destination),
            "atSec": 2.25,
        }
    )

    assert result == {"path": str(destination)}
    assert calls == [(source, destination, 2.25)]


def test_conversion_failure_keeps_the_source(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    manager = _manager([], popen=lambda command, **kwargs: _FakeProcess(command))
    job = manager._prepare(_params(tmp_path, convertTo="mp3", outputName="Song.mp3"))
    assert job.work_dir is not None
    job.work_dir.mkdir()
    source = job.work_dir / "media.m4a"
    source.write_bytes(b"source")

    def failing_converter(input_path: Path, output_path: Path, target: str) -> None:
        output_path.write_bytes(b"partial")
        raise EngineError("E_FFMPEG", "Conversion failed.")

    manager._converter = failing_converter
    with pytest.raises(EngineError) as caught:
        manager._finalize(job)

    assert caught.value.code == "E_FFMPEG"
    assert source.read_bytes() == b"source"
    assert not (job.work_dir / "converted.mp3").exists()
    assert not (tmp_path / "out" / "Song.mp3").exists()


def test_failed_conversion_removes_the_staging_dir(tmp_path: Path) -> None:
    (tmp_path / "out").mkdir()
    (tmp_path / "tmp").mkdir()
    events: list[tuple[str, dict]] = []

    def failing_converter(input_path: Path, output_path: Path, target: str) -> None:
        output_path.write_bytes(b"partial")
        raise EngineError("E_FFMPEG", "Conversion failed.")

    manager = _manager(
        events,
        popen=lambda command, **kwargs: _FakeProcess(command),
        converter=failing_converter,
    )
    job = manager._prepare(_params(tmp_path, convertTo="mp3", outputName="Song.mp3"))
    manager._run(job)

    assert not (tmp_path / "out" / ".vydexio-job-1").exists()
    assert not (tmp_path / "out" / "Song.mp3").exists()
    failed = [params for method, params in events if method == "job.failed"]
    assert failed and failed[0]["code"] == "E_FFMPEG"
