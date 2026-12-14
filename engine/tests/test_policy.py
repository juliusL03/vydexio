from __future__ import annotations

import pytest

from vydexio_engine import policy
from vydexio_engine.errors import EngineError


@pytest.fixture(autouse=True)
def no_dns(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(policy, "_resolve", lambda host, port: [])


def test_accepts_public_http_and_https() -> None:
    assert policy.assert_supported_url("https://media.example.org/a.mp4").startswith("https://")
    assert policy.assert_supported_url("http://93.184.216.34/a.mp4").startswith("http://")


def test_rejects_non_http_schemes_and_credentials() -> None:
    with pytest.raises(EngineError) as scheme:
        policy.assert_supported_url("ftp://example.com/a.mp4")
    assert scheme.value.code == "E_UNSUPPORTED_SCHEME"

    with pytest.raises(EngineError) as credentials:
        policy.assert_supported_url("https://user:secret@example.com/a.mp4")
    assert credentials.value.code == "E_INVALID_URL"


@pytest.mark.parametrize(
    "url",
    [
        "http://localhost/a.mp4",
        "http://app.localhost/a.mp4",
        "http://127.0.0.1/a.mp4",
        "http://10.0.0.1/a.mp4",
        "http://192.168.1.1/a.mp4",
        "http://169.254.169.254/latest/meta-data",
        "http://[::1]/a.mp4",
        "http://[fd00::1]/a.mp4",
        "http://[::ffff:127.0.0.1]/a.mp4",
    ],
)
def test_rejects_private_and_local_hosts(url: str) -> None:
    with pytest.raises(EngineError) as captured:
        policy.assert_supported_url(url)
    assert captured.value.code == "E_BLOCKED_HOST"


def test_dns_resolution_blocks_private_addresses(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(policy, "_resolve", lambda host, port: ["10.1.2.3"])
    with pytest.raises(EngineError) as captured:
        policy.assert_supported_url("https://rebind.example.org/a.mp4")
    assert captured.value.code == "E_BLOCKED_HOST"


def test_refusal_classification_is_conservative() -> None:
    assert policy.refusal_from_text("ERROR: This video is DRM protected") == policy.Refusal(
        "restricted", "drm"
    )
    assert policy.refusal_from_text("Sign in to confirm you're not a bot") == policy.Refusal(
        "restricted", "auth"
    )
    assert policy.refusal_from_text("This video is not available in your country") == (
        policy.Refusal("restricted", "geo")
    )
    assert policy.refusal_from_text("This video requires a premium subscription") == (
        policy.Refusal("restricted", "paywall")
    )
    assert policy.refusal_from_text("Unsupported URL: https://example.com") == policy.Refusal(
        "unsupported"
    )
    assert policy.refusal_from_text("Video unavailable") == policy.Refusal("unavailable")
    assert policy.refusal_from_text("Connection reset by peer") is None


def test_error_classification_has_stable_codes() -> None:
    assert policy.error_from_text("HTTP Error 429: Too Many Requests").code == "E_RATE_LIMITED"
    assert policy.error_from_text("No space left on device").code == "E_DISK_FULL"
    assert policy.error_from_text("Permission denied").code == "E_PERMISSION"
    assert policy.error_from_text("ffmpeg not found").code == "E_FFMPEG"
    assert policy.error_from_text("timed out").code == "E_TIMEOUT"
    assert policy.error_from_text("HTTP Error 503").code == "E_NETWORK"


def test_redact_strips_query_and_credentials() -> None:
    assert policy.redact("https://user:pass@example.com/a?token=1") == "example.com/a"
