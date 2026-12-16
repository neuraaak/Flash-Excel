"""The output of a run must never replace one of its source files."""

import pytest

from flash_excel.io.writer import ensure_output_is_not_an_input, resolve_output_path


def test_output_that_is_the_source_is_refused(tmp_path):
    source = tmp_path / "data.csv"
    source.write_text("a\n1\n", encoding="utf-8")
    out_path, _ = resolve_output_path(source, "keep", tmp_path, "{name}")

    with pytest.raises(ValueError, match="would overwrite the source file"):
        ensure_output_is_not_an_input(out_path, [source])


def test_output_that_is_another_batch_source_is_refused(tmp_path):
    """In a batch, file A's output must not replace file B before B is read."""
    a = tmp_path / "a.csv"
    b = tmp_path / "a_clean.csv"
    for path in (a, b):
        path.write_text("a\n1\n", encoding="utf-8")
    out_path, _ = resolve_output_path(a, "keep", tmp_path, "{name}_clean")

    with pytest.raises(ValueError, match="a_clean.csv"):
        ensure_output_is_not_an_input(out_path, [a, b])


def test_output_matching_a_source_through_dot_segments_is_refused(tmp_path):
    source = tmp_path / "data.csv"
    source.write_text("a\n1\n", encoding="utf-8")
    (tmp_path / "sub").mkdir()

    with pytest.raises(ValueError):
        ensure_output_is_not_an_input(tmp_path / "sub" / ".." / "data.csv", [source])


def test_output_differing_from_a_source_by_case_only_is_refused(tmp_path, monkeypatch):
    """Windows paths ignore case: Data.CSV and data.csv are one file."""
    source = tmp_path / "data.csv"
    monkeypatch.setattr(
        "flash_excel.io.writer.os.path.normcase", lambda p: str(p).lower()
    )

    with pytest.raises(ValueError):
        ensure_output_is_not_an_input(tmp_path / "DATA.CSV", [source])


def test_distinct_output_is_accepted(tmp_path):
    source = tmp_path / "data.csv"
    source.write_text("a\n1\n", encoding="utf-8")

    ensure_output_is_not_an_input(tmp_path / "data_clean.csv", [source])
