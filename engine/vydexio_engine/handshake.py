"""Handshake token handling.

Rust generates a fresh token per launch and passes it through the environment.
The engine echoes it in its first frame; Rust kills the process when it does not
match. There is no default token: running the engine without one is a startup
error, not an unauthenticated mode.
"""

from __future__ import annotations

import os

from . import ENGINE_VERSION, PROTOCOL_VERSION


def token_from_env(environ: dict[str, str] | None = None) -> str:
    source = os.environ if environ is None else environ
    token = source.get("VYDEXIO_ENGINE_TOKEN", "").strip()
    if not token:
        raise RuntimeError("VYDEXIO_ENGINE_TOKEN is required")
    protocol = source.get("VYDEXIO_PROTOCOL", "").strip()
    if protocol and protocol != str(PROTOCOL_VERSION):
        raise RuntimeError(f"VYDEXIO_PROTOCOL must be {PROTOCOL_VERSION}")
    return token


def ready_frame(token: str) -> dict:
    return {
        "jsonrpc": "2.0",
        "method": "ready",
        "params": {
            "token": token,
            "engineVersion": ENGINE_VERSION,
            "protocol": PROTOCOL_VERSION,
        },
    }
