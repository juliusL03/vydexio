"""URL safety and refusal classification.

Rust is authoritative for policy, but the engine re-checks the URL it is about
to hand to yt-dlp: a future command bug must not turn the engine into an SSRF
proxy. Classification only *reports* a refusal reason; Rust decides the copy.
"""

from __future__ import annotations

import ipaddress
import re
import socket
from dataclasses import dataclass
from urllib.parse import urlsplit

from .errors import EngineError

_BLOCKED_SUFFIXES = (".localhost", ".local", ".internal", ".home.arpa")
_BLOCKED_HOSTNAMES = {
    "localhost",
    "metadata",
    "metadata.google.internal",
    "instance-data",
}

_DRM = re.compile(
    r"(drm|widevine|playready|fairplay|need\s+drm|protected\s+by\s+drm)",
    re.IGNORECASE,
)
_AUTH = re.compile(
    r"(sign\s+in\s+to\s+confirm|login\s+required|log\s+in|authentication|"
    r"private\s+video|members?\s*-?\s*only|requires?\s+(?:a\s+)?(?:login|account|cookie)|"
    r"cookies?\s+(?:are|is)\s+needed|not\s+available\s+to\s+you)",
    re.IGNORECASE,
)
_GEO = re.compile(
    r"(not\s+available\s+in\s+your\s+country|blocked\s+it\s+in\s+your\s+country|"
    r"not\s+available\s+from\s+your\s+location|geo[-\s]?restrict|region[-\s]?locked|"
    r"available\s+in\s+your\s+region)",
    re.IGNORECASE,
)
_PAYWALL = re.compile(
    r"(paywall|premium\s+only|purchase|rent\s+or\s+buy|subscription|"
    r"requires?\s+(?:a\s+)?(?:paid|premium)\s+(?:account|subscription))",
    re.IGNORECASE,
)
_UNSUPPORTED = re.compile(
    r"(unsupported\s+url|no\s+video\s+formats|no\s+formats|"
    r"there(?:'s|\s+is)\s+no\s+video|is\s+not\s+a\s+valid\s+url|"
    r"unable\s+to\s+extract)",
    re.IGNORECASE,
)
_UNAVAILABLE = re.compile(
    r"(video\s+unavailable|this\s+video\s+is\s+(?:not\s+available|unavailable)|"
    r"has\s+been\s+removed|does\s+not\s+exist|HTTP\s+Error\s+404|404\s+Not\s+Found|"
    r"content\s+is\s+not\s+available)",
    re.IGNORECASE,
)
_RATE_LIMIT = re.compile(r"(HTTP\s+Error\s+429|too\s+many\s+requests|rate[-\s]?limit)", re.I)
_DISK = re.compile(r"(no\s+space\s+left|disk\s+full|not\s+enough\s+space)", re.I)
_PERMISSION = re.compile(r"(permission\s+denied|access\s+is\s+denied|EACCES|EPERM)", re.I)
_FFMPEG = re.compile(r"(ffmpeg|ffprobe|postprocessing|conversion\s+failed)", re.I)
_TIMEOUT = re.compile(r"(timed?\s*out|timeout|temporary\s+failure)", re.I)
_NETWORK = re.compile(
    r"(connection\s+(?:reset|refused|aborted)|network\s+is\s+unreachable|"
    r"name\s+or\s+service\s+not\s+known|SSL|TLS|certificate|"
    r"HTTP\s+Error\s+5\d\d|remote\s+end\s+closed)",
    re.I,
)


@dataclass(frozen=True, slots=True)
class Refusal:
    """A refusal the UI can render without offering a bypass."""

    state: str  # "restricted" | "unavailable" | "unsupported"
    reason: str | None = None  # "drm" | "auth" | "geo" | "paywall"


def _is_private_address(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        address.is_private
        or address.is_loopback
        or address.is_link_local
        or address.is_multicast
        or address.is_reserved
        or address.is_unspecified
    )


def _resolve(host: str, port: int) -> list[str]:
    """Best-effort resolution. Failure is not a block; yt-dlp will report it."""

    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except OSError:
        return []
    return sorted({info[4][0] for info in infos})


def assert_supported_url(raw: str) -> str:
    """Validates scheme, credentials, and host reachability policy."""

    value = raw.strip()
    if not value or len(value) > 2048:
        raise EngineError("E_INVALID_URL", "That link is not valid.", retryable=False)

    parts = urlsplit(value)
    if parts.scheme not in ("http", "https"):
        raise EngineError(
            "E_UNSUPPORTED_SCHEME",
            "Only http:// and https:// links are supported.",
            retryable=False,
        )
    if parts.username or parts.password:
        raise EngineError(
            "E_INVALID_URL",
            "Links with a username or password are not supported.",
            retryable=False,
        )

    host = parts.hostname
    if not host:
        raise EngineError("E_INVALID_URL", "That link is missing a host name.", retryable=False)

    lowered = host.lower().rstrip(".")
    if lowered in _BLOCKED_HOSTNAMES or any(
        lowered == suffix[1:] or lowered.endswith(suffix) for suffix in _BLOCKED_SUFFIXES
    ):
        raise EngineError(
            "E_BLOCKED_HOST",
            "Links to local or private network addresses are not supported.",
            retryable=False,
        )

    try:
        literal = ipaddress.ip_address(lowered)
    except ValueError:
        literal = None

    if literal is not None:
        if _is_private_address(literal):
            raise EngineError(
                "E_BLOCKED_HOST",
                "Links to local or private network addresses are not supported.",
                retryable=False,
            )
        return value

    port = parts.port or (443 if parts.scheme == "https" else 80)
    for resolved in _resolve(lowered, port):
        try:
            address = ipaddress.ip_address(resolved)
        except ValueError:
            continue
        if _is_private_address(address):
            raise EngineError(
                "E_BLOCKED_HOST",
                "Links to local or private network addresses are not supported.",
                retryable=False,
            )

    return value


def refusal_from_text(text: str) -> Refusal | None:
    """Classifies yt-dlp's human-readable failure text into a refusal."""

    if not text:
        return None
    if _DRM.search(text):
        return Refusal("restricted", "drm")
    if _AUTH.search(text):
        return Refusal("restricted", "auth")
    if _PAYWALL.search(text):
        return Refusal("restricted", "paywall")
    if _GEO.search(text):
        return Refusal("restricted", "geo")
    if _UNSUPPORTED.search(text):
        return Refusal("unsupported")
    if _UNAVAILABLE.search(text):
        return Refusal("unavailable")
    return None


_URL_RE = re.compile(r"https?://[^\s\"'<>]+")
_HTTP_ERROR = re.compile(r"HTTP\s+Error\s+(\d{3})", re.I)


def _redact_detail(text: str) -> str | None:
    if not text:
        return None

    def repl(match: re.Match[str]) -> str:
        value = match.group(0)
        host = re.match(r"^(https?://[^/?#]+)", value)
        return (host.group(1) + "/…") if host else "https://…"

    lines = [line.strip() for line in text.strip().splitlines() if line.strip()]
    if not lines:
        return None
    # Prefer the last ERROR line; yt-dlp usually puts the actionable message last.
    picked = next((line for line in reversed(lines) if line.lower().startswith("error")), lines[-1])
    picked = _URL_RE.sub(repl, picked)
    return picked[:500]


def error_from_text(text: str) -> EngineError:
    """Maps a non-refusal yt-dlp failure to a stable engine error."""

    detail = _redact_detail(text)

    refusal = refusal_from_text(text)
    if refusal is not None:
        if refusal.state == "unsupported":
            return EngineError(
                "E_NO_FORMATS",
                "That link does not expose a downloadable format.",
                retryable=False,
                detail=detail,
            )
        if refusal.state == "unavailable":
            return EngineError(
                "E_NOT_FOUND",
                "That media is no longer available.",
                retryable=False,
                detail=detail,
            )
        return {
            "drm": EngineError(
                "E_DRM",
                "This source restricts downloads with DRM.",
                retryable=False,
                detail=detail,
            ),
            "auth": EngineError(
                "E_AUTH_REQUIRED",
                "This source requires an account to download.",
                retryable=False,
                detail=detail,
            ),
            "geo": EngineError(
                "E_GEO_BLOCKED",
                "This media is not available in your region.",
                retryable=False,
                detail=detail,
            ),
            "paywall": EngineError(
                "E_PAYWALL",
                "This media requires a paid account.",
                retryable=False,
                detail=detail,
            ),
        }.get(
            refusal.reason or "",
            EngineError("E_INTERNAL", "The source refused the download.", retryable=False, detail=detail),
        )

    if _RATE_LIMIT.search(text):
        return EngineError(
            "E_RATE_LIMITED",
            "The source is rate limiting requests. Try again in a moment.",
            retryable=True,
            detail=detail,
        )
    if _DISK.search(text):
        return EngineError(
            "E_DISK_FULL",
            "There is not enough free space to save this file.",
            retryable=False,
            detail=detail,
        )
    if _PERMISSION.search(text):
        return EngineError(
            "E_PERMISSION",
            "The destination folder could not be written to.",
            retryable=False,
            detail=detail,
        )
    if _FFMPEG.search(text):
        return EngineError(
            "E_FFMPEG",
            "The media could not be processed.",
            retryable=True,
            detail=detail,
        )
    if _TIMEOUT.search(text):
        return EngineError(
            "E_TIMEOUT",
            "The source took too long to respond.",
            retryable=True,
            detail=detail,
        )

    http_error = _HTTP_ERROR.search(text)
    if http_error:
        status = http_error.group(1)
        if status == "403":
            return EngineError(
                "E_NETWORK",
                "The source denied the request (HTTP 403).",
                retryable=True,
                detail=detail,
            )
        if status == "401":
            return EngineError(
                "E_AUTH_REQUIRED",
                "This source requires an account to download.",
                retryable=False,
                detail=detail,
            )

    return EngineError(
        "E_NETWORK",
        "The source could not be reached.",
        retryable=True,
        detail=detail,
    )


def redact(text: str) -> str:
    """Strips query strings and credentials before anything reaches a log."""

    if not text:
        return text
    without_query = text.split("?", 1)[0]
    if "@" in without_query:
        without_query = without_query.rsplit("@", 1)[-1]
    return without_query
