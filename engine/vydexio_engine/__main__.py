"""Engine entry point: handshake, NDJSON loop, method dispatch."""

from __future__ import annotations

import logging
import re
import sys
import threading
from typing import Any, Callable, TextIO

from . import ENGINE_VERSION, PROTOCOL_VERSION
from .downloader import DownloadManager
from .errors import EngineError
from .handshake import ready_frame, token_from_env
from .probe import ProbeRunner
from .protocol import (
    INTERNAL_ERROR,
    RpcError,
    RpcRequest,
    encode,
    error,
    notification,
    parse_request,
    success,
)
from .ytdlp import run_ytdlp_cli

LOGGER = logging.getLogger("vydexio_engine")

_URL_RE = re.compile(r"https?://[^\s\"'<>]+")


def _redact_text(text: str) -> str:
    def repl(match: re.Match[str]) -> str:
        url = match.group(0)
        host = re.match(r"^(https?://[^/?#]+)", url)
        return (host.group(1) + "/…") if host else "https://…"

    return _URL_RE.sub(repl, text)


class _RedactFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = _redact_text(str(record.msg))
        if isinstance(record.args, tuple):
            record.args = tuple(
                _redact_text(arg) if isinstance(arg, str) else arg for arg in record.args
            )
        elif isinstance(record.args, dict):
            record.args = {
                key: _redact_text(value) if isinstance(value, str) else value
                for key, value in record.args.items()
            }
        return True


class EngineLoop:
    def __init__(
        self,
        stdin: TextIO,
        stdout: TextIO,
        token: str,
        *,
        probe_runner: ProbeRunner | None = None,
        manager: DownloadManager | None = None,
        background_probes: bool = True,
    ) -> None:
        self._stdin = stdin
        self._stdout = stdout
        self._token = token
        self._write_lock = threading.Lock()
        self._probe_runner = probe_runner or ProbeRunner()
        self._manager = manager or DownloadManager(self._notify)
        self._background_probes = background_probes
        self._stopped = False

    def run(self) -> int:
        self._write(ready_frame(self._token))
        for line in self._stdin:
            if self._stopped:
                break
            if not line.strip():
                continue
            self._dispatch_line(line)
            if self._stopped:
                break
        self._manager.shutdown()
        return 0

    def _dispatch_line(self, line: str) -> None:
        try:
            request = parse_request(line)
        except RpcError as rpc_error:
            data = rpc_error.data or {}
            self._write(
                error(
                    None,
                    rpc_error.code,
                    rpc_error.message,
                    wire_code=str(data.get("code", "E_INTERNAL")),
                    retryable=bool(data.get("retryable", False)),
                )
            )
            return

        if request.method == "probe":
            if self._background_probes:
                threading.Thread(
                    target=self._handle_probe,
                    args=(request,),
                    name=f"probe-{request.id[:8]}",
                    daemon=True,
                ).start()
            else:
                self._handle_probe(request)
            return

        try:
            result = self._handle_sync(request)
        except RpcError as rpc_error:
            self._write(
                error(
                    request.id,
                    rpc_error.code,
                    rpc_error.message,
                    wire_code=str((rpc_error.data or {}).get("code", "E_INTERNAL")),
                )
            )
            return
        except EngineError as engine_error:
            self._write(self._engine_error(request.id, engine_error))
            return
        except ValueError as value_error:
            self._write(
                error(
                    request.id,
                    INTERNAL_ERROR,
                    str(value_error),
                    wire_code="E_INTERNAL",
                )
            )
            return
        except Exception as unexpected:  # pragma: no cover - defensive boundary
            LOGGER.exception("Unhandled engine request error")
            self._write(
                error(
                    request.id,
                    INTERNAL_ERROR,
                    "The media engine hit an unexpected problem.",
                    wire_code="E_INTERNAL",
                    retryable=True,
                    detail=str(unexpected),
                )
            )
            return

        if request.method == "shutdown":
            self._write(success(request.id, result))
            self._stopped = True
            self._manager.shutdown()
            return
        self._write(success(request.id, result))

    def _handle_sync(self, request: RpcRequest) -> dict:
        if request.method == "download":
            self._manager.start(request.params)
            return {"accepted": True}
        if request.method == "pause":
            job_id = str(request.params["jobId"])
            paused = self._manager.pause(job_id)
            return {"paused": paused}
        if request.method == "cancel":
            job_id = str(request.params["jobId"])
            delete_partial = bool(request.params.get("deletePartial", True))
            self._manager.cancel(job_id, delete_partial)
            return {"canceled": True}
        if request.method == "convert":
            return self._manager.convert(request.params)
        if request.method == "thumbnail":
            return self._manager.thumbnail(request.params)
        if request.method == "shutdown":
            return {"ok": True}
        raise RpcError(INTERNAL_ERROR, f"Unhandled method: {request.method}")

    def _handle_probe(self, request: RpcRequest) -> None:
        try:
            result = self._probe_runner.probe(str(request.params["url"]))
        except EngineError as engine_error:
            self._write(self._engine_error(request.id, engine_error))
            return
        except Exception as unexpected:  # pragma: no cover - defensive boundary
            LOGGER.exception("Unhandled probe error")
            self._write(
                error(
                    request.id,
                    INTERNAL_ERROR,
                    "The media engine hit an unexpected problem.",
                    wire_code="E_INTERNAL",
                    retryable=True,
                    detail=str(unexpected),
                )
            )
            return

        self._write(success(request.id, result))

    def _engine_error(self, request_id: str, error_value: EngineError) -> dict:
        return error(
            request_id,
            INTERNAL_ERROR,
            error_value.message,
            wire_code=error_value.code,
            retryable=error_value.retryable,
            detail=error_value.detail,
        )

    def _notify(self, method: str, params: dict) -> None:
        self._write(notification(method, params))

    def _write(self, frame: dict) -> None:
        with self._write_lock:
            try:
                self._stdout.write(encode(frame))
                self._stdout.flush()
            except (BrokenPipeError, ValueError):
                self._stopped = True


def configure_logging() -> None:
    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(
        logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
    )
    handler.addFilter(_RedactFilter())
    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(logging.INFO)


def main(argv: list[str] | None = None) -> int:
    arguments = list(sys.argv[1:] if argv is None else argv)
    if arguments and arguments[0] == "--yt-dlp":
        return run_ytdlp_cli(arguments[1:])

    configure_logging()
    try:
        token = token_from_env()
    except RuntimeError as error_value:
        print(f"vydexio-engine: {error_value}", file=sys.stderr)
        return 2

    LOGGER.info(
        "Starting engine %s (protocol %s)",
        ENGINE_VERSION,
        PROTOCOL_VERSION,
    )
    return EngineLoop(sys.stdin, sys.stdout, token).run()


if __name__ == "__main__":  # pragma: no cover - exercised through main()
    raise SystemExit(main())
