# ///////////////////////////////////////////////////////////////
# TEST - Headless CLI runner
# Project: flash-excel
# ///////////////////////////////////////////////////////////////

"""Batch behaviour and exit codes of the headless entry point."""

from __future__ import annotations

from pathlib import Path

import polars as pl
import pytest
from rich.text import Text

from flash_excel.cli import main

_PRESET = """[meta]
name = "Clean"
csv_separator = ";"

[[steps]]
action = "drop_columns"
columns = ["temporary"]
"""


@pytest.fixture
def workspace(tmp_path: Path) -> Path:
    """A preset, two valid sources and one the preset cannot process."""
    (tmp_path / "clean.toml").write_text(_PRESET, encoding="utf-8")
    for name, value in (("a", 1.5), ("b", 2.25)):
        pl.DataFrame({"name": [name], "value": [value], "temporary": [1]}).write_csv(
            tmp_path / f"{name}.csv", separator=";"
        )
    # No "temporary" column: drop_columns raises, and the batch must go on.
    pl.DataFrame({"name": ["c"]}).write_csv(tmp_path / "broken.csv", separator=";")
    return tmp_path


def _run(workspace: Path, *sources: str, extra: list[str] | None = None) -> int:
    return main(
        [
            "--preset",
            str(workspace / "clean.toml"),
            "--input",
            *[str(workspace / s) for s in sources],
            "--output",
            str(workspace / "out"),
            *(extra or []),
        ]
    )


def test_batch_writes_one_output_per_source(workspace):
    assert _run(workspace, "a.csv", "b.csv") == 0
    written = sorted(p.name for p in (workspace / "out").iterdir())
    assert written == ["a_clean.csv", "b_clean.csv"]


def test_a_failing_source_does_not_cancel_the_others(workspace):
    """A file locked by Excel must not drop the rest of a scheduled run."""
    assert _run(workspace, "broken.csv", "a.csv") == 1
    assert (workspace / "out" / "a_clean.csv").exists()


def test_format_override_changes_the_extension(workspace):
    assert _run(workspace, "a.csv", extra=["--format", "parquet"]) == 0
    assert (workspace / "out" / "a_clean.parquet").exists()


def test_pattern_renames_the_output(workspace):
    assert _run(workspace, "a.csv", extra=["--pattern", "{name}-2026"]) == 0
    assert (workspace / "out" / "a-2026.csv").exists()


def test_missing_preset_is_a_usage_error(workspace):
    with pytest.raises(SystemExit) as excinfo:
        main(["--input", str(workspace / "a.csv")])
    assert excinfo.value.code == 2


@pytest.mark.parametrize("flag", ["--version", "-v"])
def test_version_exits_without_processing(flag, capsys):
    from flash_excel import __version__

    assert main([flag]) == 0
    assert f"Flash-Excel {__version__}" in capsys.readouterr().out


@pytest.mark.parametrize("flag", ["--help", "-h"])
def test_help_lists_options_and_docs(flag, capsys):
    assert main([flag]) == 0
    output = Text.from_ansi(capsys.readouterr().out).plain
    assert "docs" in output
    assert "update" in output
    assert "--preset" in output


@pytest.mark.parametrize("opened", [True, False])
def test_docs_opens_product_documentation(opened, monkeypatch, capsys):
    from flash_excel import __version__
    from flash_excel.cli import DOCS_URL

    assert f"https://neuraaak.github.io/Flash-Excel/{__version__}/" == DOCS_URL

    calls = []
    monkeypatch.setattr(
        "flash_excel.cli.webbrowser.open",
        lambda url, new: calls.append((url, new)) or opened,
    )
    assert main(["docs"]) == 0
    assert calls == [(DOCS_URL, 2)]
    assert DOCS_URL in capsys.readouterr().out


def test_docs_browser_error_returns_failure(monkeypatch, capsys):
    def fail(*_args, **_kwargs):
        raise OSError("Browser unavailable")

    monkeypatch.setattr("flash_excel.cli.webbrowser.open", fail)
    assert main(["docs"]) == 1
    assert "Browser unavailable" in capsys.readouterr().err


def test_repeated_input_options_keep_file_order(workspace):
    assert _run(workspace, "a.csv", extra=["--input", str(workspace / "b.csv")]) == 0
    assert sorted(p.name for p in (workspace / "out").iterdir()) == [
        "a_clean.csv",
        "b_clean.csv",
    ]


@pytest.mark.parametrize(
    "args",
    [
        ["--unknown"],
        ["--preset", "x.toml"],
        ["--preset", "x.toml", "--input"],
        ["--preset", "x.toml", "--input", "a.csv", "--format", "bad"],
    ],
)
def test_invalid_arguments_are_usage_errors(args):
    with pytest.raises(SystemExit) as excinfo:
        main(args)
    assert excinfo.value.code == 2


def test_output_overwriting_its_source_fails_and_leaves_it_untouched(workspace):
    """Source folder as destination, {name} pattern, keep format."""
    source = workspace / "a.csv"
    original = source.read_bytes()

    code = main(
        [
            "--preset",
            str(workspace / "clean.toml"),
            "--input",
            str(source),
            "--output",
            str(workspace),
            "--pattern",
            "{name}",
        ]
    )

    assert code == 1
    assert source.read_bytes() == original
