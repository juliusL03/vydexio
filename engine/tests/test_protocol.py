from __future__ import annotations

import json

import pytest

from vydexio_engine.protocol import (
    INVALID_PARAMS,
    METHOD_NOT_FOUND,
    PARSE_ERROR,
    RpcError,
    encode,
    parse_request,
)


def test_parses_a_probe_request() -> None:
    request = parse_request(
        json.dumps(
            {
                "jsonrpc": "2.0",
                "id": "req-1",
                "method": "probe",
                "params": {"url": "https://example.com/a.mp4", "requestId": "r1"},
            }
        )
    )
    assert request.id == "req-1"
    assert request.method == "probe"
    assert request.params["requestId"] == "r1"


def test_rejects_malformed_json() -> None:
    with pytest.raises(RpcError) as captured:
        parse_request("{not json")
    assert captured.value.code == PARSE_ERROR


def test_rejects_unknown_method_and_params() -> None:
    with pytest.raises(RpcError) as unknown_method:
        parse_request(
            json.dumps(
                {"jsonrpc": "2.0", "id": "1", "method": "exec", "params": {}}
            )
        )
    assert unknown_method.value.code == METHOD_NOT_FOUND

    with pytest.raises(RpcError) as unknown_param:
        parse_request(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "id": "1",
                    "method": "probe",
                    "params": {
                        "url": "https://example.com/a.mp4",
                        "requestId": "r1",
                        "extra": True,
                    },
                }
            )
        )
    assert unknown_param.value.code == INVALID_PARAMS


def test_rejects_missing_required_params() -> None:
    with pytest.raises(RpcError) as captured:
        parse_request(
            json.dumps(
                {"jsonrpc": "2.0", "id": "1", "method": "download", "params": {}}
            )
        )
    assert captured.value.code == INVALID_PARAMS


def test_requires_a_string_id() -> None:
    with pytest.raises(RpcError):
        parse_request(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "probe",
                    "params": {"url": "https://example.com", "requestId": "r"},
                }
            )
        )


def test_encodes_one_frame_per_line() -> None:
    encoded = encode({"jsonrpc": "2.0", "id": "1", "result": {"ok": True}})
    assert encoded.endswith("\n")
    assert encoded.count("\n") == 1
