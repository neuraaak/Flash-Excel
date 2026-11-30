"""Build flags reach the compiler without invoking real build stages."""

from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from rich.text import Text
from typer.testing import CliRunner

import build


@pytest.mark.parametrize("flag", ["-h", "--help"])
def test_build_help_never_starts_a_build(flag, monkeypatch):
    compiler = Mock()
    monkeypatch.setattr(build, "EzCompiler", compiler)
    result = CliRunner().invoke(build.app, [flag])
    assert result.exit_code == 0
    assert "--skip-build" in Text.from_ansi(result.output).plain
    compiler.assert_not_called()


@pytest.mark.parametrize(
    "flags", [[], ["--skip-build", "--skip-installer", "--skip-release"]]
)
def test_build_passes_skip_flags_to_pipeline(flags, monkeypatch):
    config = SimpleNamespace(console=False, include_files={"files": []})
    compiler = Mock()
    monkeypatch.setattr(build, "_force_utf8_stdout", lambda: None)
    monkeypatch.setattr(build, "Ezpl", Mock())
    monkeypatch.setattr(
        build.ConfigService, "build_compiler_config", lambda **_kwargs: config
    )
    monkeypatch.setattr(build.UpdaterService, "generate", lambda *_args: [])
    monkeypatch.setattr(build, "EzCompiler", lambda _config: compiler)
    result = CliRunner().invoke(build.app, flags)
    assert result.exit_code == 0, result.output
    compiler.run_pipeline.assert_called_once_with(
        console=False,
        skip_installer=bool(flags),
        skip_release=bool(flags),
        skip_build=bool(flags),
    )
