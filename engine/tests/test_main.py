from __future__ import annotations

import io
import json

import pytest

from vydexio_engine.__main__ import EngineLoop
from vydexio_engine.errors import EngineError
from vydexio_engine.handshake import ready_frame, token_from_env


class FakeManager:
    def __init__(self) -> None:
        self.started: list[dict] = []
        self.canceled: list[tuple[str, bool]] = []
        self.converted: list[dict] = []
        self.thumbnails: list[dict] = []
        self.shutdown_called = False

    def start(self, params: dict) -> None:
        self.started.append(params)

    def cancel(self, job_id: str, delete_partial: bool) -> None:
        self.canceled.append((job_id, delete_partial))

    def convert(self, params: dict) -> dict:
        self.converted.append(params)
        return {"accepted": True}

    def thumbnail(self, params: dict) -> dict:
        self.thumbnails.append(params)
        return {"path": "/tmp/thumb.jpg"}

    def shutdown(self) -> None:
        self.shutdown_called = True


class FakeProbe:
    def __init__(self, result: dict | None = None, error: EngineError | None = None) -> None:
        self.result = result
        self.error = error
        self.urls: list[str] = []

    def probe(self, url: str) -> dict:
        self.urls.append(url)
        if self.error is not None:
            raise self.error
        assert self.result is not None
        return self.result


def _run(lines: list[dict], *, probe: FakeProbe | None = None, manager: FakeManager | None = None):
    source = "".join(json.dumps(line) + "\n" for line in lines)
    output = io.StringIO()
    fake_manager = manager or FakeManager()
    loop = EngineLoop(
        io.StringIO(source),
        output,
        token="test-token",
        probe_runner=probe or FakeProbe({"state": "unsupported"}),
        manager=fake_manager,
        background_probes=False,
    )
    loop.run()
    return [json.loads(line) for line in output.getvalue().splitlines()], fake_manager


def _request(request_id: str, method: str, params: dict) -> dict:
    return {"jsonrpc": "2.0", "id": request_id, "method": method, "params": params}


def test_handshake_frame_echoes_the_token() -> None:
    frame = ready_frame("abc")
    assert frame["method"] == "ready"
    assert frame["params"]["token"] == "abc"
    assert frame["params"]["protocol"] == 1


def test_token_is_required(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("VYDEXIO_ENGINE_TOKEN", raising=False)
    with pytest.raises(RuntimeError):
        token_from_env()


def test_loop_writes_ready_first_then_handles_a_probe() -> None:
    probe = FakeProbe({"state": "ok", "title": "One"})
    frames, _ = _run(
        [_request("r1", "probe", {"url": "https://example.com/a.mp4", "requestId": "r1"})],
        probe=probe,
    )
    assert frames[0]["method"] == "ready"
    assert frames[1] == {"jsonrpc": "2.0", "id": "r1", "result": {"state": "ok", "title": "One"}}
    assert probe.urls == ["https://example.com/a.mp4"]


def test_probe_refusal_is_a_result_not_an_error() -> None:
    probe = FakeProbe({"state": "restricted", "reason": "drm"})
    frames, _ = _run(
        [_request("r1", "probe", {"url": "https://example.com/a.mp4", "requestId": "r1"})],
        probe=probe,
    )
    assert frames[1]["result"]["state"] == "restricted"


def test_probe_engine_error_carries_the_wire_code() -> None:
    probe = FakeProbe(error=EngineError("E_NETWORK", "Connection reset", retryable=True))
    frames, _ = _run(
        [_request("r1", "probe", {"url": "https://example.com/a.mp4", "requestId": "r1"})],
        probe=probe,
    )
    assert frames[1]["error"]["data"]["code"] == "E_NETWORK"
    assert frames[1]["error"]["data"]["retryable"] is True


def test_download_and_cancel_dispatch_to_the_manager() -> None:
    manager = FakeManager()
    frames, _ = _run(
        [
            _request(
                "r1",
                "download",
                {
                    "jobId": "job-1",
                    "url": "https://example.com/a.mp4",
                    "outputDir": "/tmp/out",
                    "tempDir": "/tmp/tmp",
                    "outputName": "Film.mp4",
                },
            ),
            _request("r2", "cancel", {"jobId": "job-1", "deletePartial": True}),
        ],
        manager=manager,
    )
    assert frames[1]["result"] == {"accepted": True}
    assert frames[2]["result"] == {"canceled": True}
    assert manager.started[0]["jobId"] == "job-1"
    assert manager.canceled == [("job-1", True)]


def test_unknown_method_returns_method_not_found() -> None:
    frames, _ = _run([_request("r1", "exec", {})])
    assert frames[1]["error"]["code"] == -32601


def test_shutdown_responds_and_stops_the_loop() -> None:
    frames, manager = _run(
        [
            _request("r1", "shutdown", {}),
            _request("r2", "probe", {"url": "https://example.com", "requestId": "r2"}),
        ]
    )
    assert frames[1]["result"] == {"ok": True}
    assert manager.shutdown_called
    assert len(frames) == 2


def test_convert_and_thumbnail_dispatch_to_the_manager() -> None:
    manager = FakeManager()
    frames, _ = _run(
        [
            _request(
                "r1",
                "convert",
                {
                    "jobId": "job-1",
                    "inputPath": "/tmp/song.m4a",
                    "target": "mp3",
                    "outputDir": "/tmp/out",
                },
            ),
            _request(
                "r2",
                "thumbnail",
                {
                    "jobId": "job-1",
                    "inputPath": "/tmp/song.mp3",
                    "outputPath": "/tmp/cover.jpg",
                },
            ),
        ],
        manager=manager,
    )

    assert frames[1]["result"] == {"accepted": True}
    assert frames[2]["result"] == {"path": "/tmp/thumb.jpg"}
    assert manager.converted[0]["target"] == "mp3"
    assert manager.thumbnails[0]["outputPath"] == "/tmp/cover.jpg"


def test_convert_ffmpeg_error_uses_the_wire_code() -> None:
    class FailingManager(FakeManager):
        def convert(self, params: dict) -> dict:
            raise EngineError("E_FFMPEG", "FFmpeg is not available.", retryable=False)

    frames, _ = _run(
        [
            _request(
                "r1",
                "convert",
                {
                    "jobId": "job-1",
                    "inputPath": "/tmp/song.m4a",
                    "target": "mp3",
                    "outputDir": "/tmp/out",
                },
            )
        ],
        manager=FailingManager(),
    )

    assert frames[1]["error"]["data"]["code"] == "E_FFMPEG"
    assert frames[1]["error"]["data"]["retryable"] is False
