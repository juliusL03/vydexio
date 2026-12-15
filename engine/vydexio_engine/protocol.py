"""NDJSON JSON-RPC 2.0 framing and parameter validation.

stdout carries protocol frames only. Any diagnostic goes to stderr.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any

PARSE_ERROR = -32700
INVALID_REQUEST = -32600
METHOD_NOT_FOUND = -32601
INVALID_PARAMS = -32602
INTERNAL_ERROR = -32603


class RpcError(Exception):
    def __init__(self, code: int, message: str, data: dict | None = None) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.data = data


@dataclass(frozen=True, slots=True)
class RpcRequest:
    id: str
    method: str
    params: dict[str, Any]


METHODS = {
    "probe",
    "download",
    "pause",
    "cancel",
    "convert",
    "thumbnail",
    "shutdown",
}

# Required/optional keys per method. Unknown keys are rejected, not ignored.
_SCHEMAS: dict[str, tuple[set[str], set[str]]] = {
    "probe": ({"url", "requestId"}, set()),
    "download": (
        {"jobId", "url", "outputDir", "tempDir", "outputName"},
        {"formatId", "convertTo", "resume", "mediaKind"},
    ),
    "pause": ({"jobId"}, set()),
    "cancel": ({"jobId"}, {"deletePartial"}),
    "convert": ({"jobId", "inputPath", "target", "outputDir"}, set()),
    "thumbnail": ({"jobId", "inputPath", "outputPath"}, {"atSec"}),
    "shutdown": (set(), set()),
}


def parse_request(line: str) -> RpcRequest:
    try:
        payload = json.loads(line)
    except json.JSONDecodeError as error:
        raise RpcError(PARSE_ERROR, "Invalid JSON.", {"code": "E_INTERNAL"}) from error

    if not isinstance(payload, dict):
        raise RpcError(INVALID_REQUEST, "Request must be an object.", {"code": "E_INTERNAL"})
    if payload.get("jsonrpc") != "2.0":
        raise RpcError(INVALID_REQUEST, "jsonrpc must be '2.0'.", {"code": "E_INTERNAL"})

    request_id = payload.get("id")
    if not isinstance(request_id, str) or not request_id:
        raise RpcError(INVALID_REQUEST, "A string id is required.", {"code": "E_INTERNAL"})

    method = payload.get("method")
    if not isinstance(method, str):
        raise RpcError(INVALID_REQUEST, "method must be a string.", {"code": "E_INTERNAL"})
    if method not in METHODS:
        raise RpcError(
            METHOD_NOT_FOUND,
            f"Unknown method: {method}",
            {"code": "E_INTERNAL", "retryable": False},
        )

    params = payload.get("params", {})
    if not isinstance(params, dict):
        raise RpcError(INVALID_PARAMS, "params must be an object.", {"code": "E_INTERNAL"})

    required, optional = _SCHEMAS[method]
    keys = set(params)
    missing = required - keys
    unknown = keys - required - optional
    if missing:
        raise RpcError(
            INVALID_PARAMS,
            f"Missing params: {', '.join(sorted(missing))}",
            {"code": "E_INTERNAL"},
        )
    if unknown:
        raise RpcError(
            INVALID_PARAMS,
            f"Unknown params: {', '.join(sorted(unknown))}",
            {"code": "E_INTERNAL"},
        )

    return RpcRequest(id=request_id, method=method, params=params)


def success(request_id: str | None, result: Any) -> dict:
    return {"jsonrpc": "2.0", "id": request_id, "result": result}


def error(
    request_id: str | None,
    code: int,
    message: str,
    *,
    wire_code: str = "E_INTERNAL",
    retryable: bool = False,
    detail: str | None = None,
) -> dict:
    data: dict[str, Any] = {"code": wire_code, "message": message, "retryable": retryable}
    if detail:
        data["detail"] = detail
    return {
        "jsonrpc": "2.0",
        "id": request_id,
        "error": {"code": code, "message": message, "data": data},
    }


def notification(method: str, params: dict) -> dict:
    return {"jsonrpc": "2.0", "method": method, "params": params}


def encode(frame: dict) -> str:
    return json.dumps(frame, ensure_ascii=False, separators=(",", ":")) + "\n"
