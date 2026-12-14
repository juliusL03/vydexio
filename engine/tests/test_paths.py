from __future__ import annotations

from pathlib import Path

import pytest

from vydexio_engine import paths


def test_sanitizes_invalid_characters_and_reserved_names() -> None:
    assert paths.sanitize_component(' bad/name:*?"<>| ') == "bad name"
    assert paths.sanitize_component("CON") == "CON file"
    assert paths.sanitize_component("....") == ""
    assert paths.sanitize_component("A" * 300).__len__() == paths.MAX_STEM


def test_output_name_keeps_a_safe_extension() -> None:
    assert paths.sanitize_output_name("Alpine escape.MP4") == "Alpine escape.mp4"
    assert paths.sanitize_output_name("", fallback="fallback.mp4") == "fallback.mp4"
    assert paths.with_extension("Title.mkv", "mp3") == "Title.mp3"


def test_unique_target_never_overwrites(tmp_path: Path) -> None:
    (tmp_path / "film.mp4").write_text("one")
    target = paths.unique_target(tmp_path, "film.mp4")
    assert target.name == "film (2).mp4"
    target.write_text("two")
    assert paths.unique_target(tmp_path, "film.mp4").name == "film (3).mp4"


def test_containment_rejects_traversal(tmp_path: Path) -> None:
    inside = tmp_path / "inside"
    inside.mkdir()
    with pytest.raises(ValueError):
        paths.ensure_within(inside, tmp_path / "outside.mp4")
    assert paths.ensure_within(inside, inside / "ok.mp4") == (inside / "ok.mp4").resolve()


def test_work_dir_is_hidden_and_sanitized(tmp_path: Path) -> None:
    staging = paths.work_dir(tmp_path, "../../evil id")
    assert staging.parent == tmp_path.resolve()
    assert staging.name == ".vydexio-evilid"
    staging.mkdir()
    (staging / "media.mp4").write_bytes(b"partial")
    paths.remove_tree(staging)
    assert not staging.exists()
