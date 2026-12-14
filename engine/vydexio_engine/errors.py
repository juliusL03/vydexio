"""Stable engine errors.

The wire `code` values mirror `ErrorCode` in
`docs/architecture/INTEGRATION_CONTRACTS.md`. Messages are user-safe; they are
never raw yt-dlp output.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(slots=True)
class EngineError(Exception):
    code: str
    message: str
    retryable: bool = False
    detail: str | None = None

    def __str__(self) -> str:  # pragma: no cover - trivial
        return f"{self.code}: {self.message}"


def timeout(message: str = "The source took too long to respond.") -> EngineError:
    return EngineError("E_TIMEOUT", message, retryable=True)


def canceled() -> EngineError:
    return EngineError("E_CANCELED", "The download was canceled.", retryable=False)


def network(message: str = "The source could not be reached.") -> EngineError:
    return EngineError("E_NETWORK", message, retryable=True)


def internal(message: str = "The media engine hit an unexpected problem.") -> EngineError:
    return EngineError("E_INTERNAL", message, retryable=True)
