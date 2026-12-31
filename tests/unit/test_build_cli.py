"""Build flags reach the compiler without invoking real build stages."""

import importlib.util
import runpy
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import eztuf
import pytest
from rich.text import Text
from typer.testing import CliRunner

import build


@pytest.fixture
def compiler_config(tmp_path):
    return build.ConfigService.build_compiler_config(
        pyproject_path=build.PROJECT_ROOT / "pyproject.toml", search_dir=tmp_path
    )


def test_v5_config_preserves_the_update_channel_and_installer(compiler_config):
    assert compiler_config.tuf_repo_dir == Path(".tufup/repo")
    assert compiler_config.tuf_keys_dir == Path(".tufup/keys-v5")
    assert compiler_config.installer.app_id == "{F3A2C1B4-8E5D-4F9A-B2C7-1D3E6F8A0C5B}"
    assert compiler_config.installer.per_user is True
    assert compiler_config.tuf_updater_gui is True
    assert compiler_config.tuf_expiration_days == dict.fromkeys(
        ["root", "targets", "snapshot", "timestamp"], 365
    )


def test_v5_generated_updater_exposes_the_bridge_api(
    compiler_config, tmp_path, monkeypatch
):
    # A dummy public root exercises generation without reading real signing keys.
    compiler_config.tuf_repo_dir = tmp_path / "repo"
    metadata = compiler_config.tuf_repo_dir / "metadata"
    metadata.mkdir(parents=True)
    (metadata / "root.json").write_text("{}", encoding="utf-8")
    client_dir = tmp_path / "client"
    files = build.UpdaterService.generate(compiler_config, client_dir)
    assert {file.name for file in files} == {"settings.py", "update.py", "root.json"}
    spec = importlib.util.spec_from_file_location(
        "settings", client_dir / "settings.py"
    )
    settings = importlib.util.module_from_spec(spec)
    monkeypatch.setitem(sys.modules, "settings", settings)
    spec.loader.exec_module(settings)
    updater = runpy.run_path(str(client_dir / "update.py"))
    assert callable(updater["get_latest_version"])
    assert callable(updater["check_and_apply"])
    assert callable(updater["_make_client"])
    assert updater["Client"].__module__ == "eztuf.client"
    assert settings.UPDATER_GUI is True
    assert settings.GUI_THEME == "system"
    assert settings.GUI_ACCENT == "#96CD32"
    client = SimpleNamespace(download_and_apply_update=Mock(side_effect=SystemExit(0)))
    check_and_apply = updater["check_and_apply"]
    monkeypatch.setitem(check_and_apply.__globals__, "_make_client", lambda: client)
    monkeypatch.setitem(
        check_and_apply.__globals__,
        "_refresh_and_check",
        lambda *_args: SimpleNamespace(version="9.9.9"),
    )
    # Installed application: the restart replays the arguments of this launch.
    executable = tmp_path / "Flash-Excel.exe"
    monkeypatch.setitem(check_and_apply.__globals__, "EXECUTABLE", executable)
    monkeypatch.setattr(sys, "argv", [str(executable), "--debug"])
    with pytest.raises(SystemExit):
        check_and_apply(skip_confirmation=True)
    client.download_and_apply_update.assert_called_once_with(
        confirm=updater["_confirm"],
        skip_confirmation=True,
        gui=True,
        gui_theme=settings.GUI_THEME,
        gui_accent=settings.GUI_ACCENT,
        gui_language="system",
        gui_layout="compact",
        gui_buttons="square",
        gui_background="orbits",
        gui_icon=Path(eztuf.__file__).parents[1] / settings.GUI_ICON,
        restart_command=[str(executable), "--debug"],
    )
    assert (client_dir / "root.json").read_text(encoding="utf-8") == "{}"


@pytest.mark.parametrize(
    ("arguments", "compiler", "option"),
    [
        ([], "Nuitka", "include-package-data"),
        (["--compiler", "PyInstaller"], "PyInstaller", "collect-all"),
    ],
)
def test_compiler_choice_selects_its_own_options(
    arguments, compiler, option, monkeypatch
):
    ez_compiler = Mock()
    monkeypatch.setattr(build, "_force_utf8_stdout", lambda: None)
    monkeypatch.setattr(build, "Ezpl", Mock())
    monkeypatch.setattr(build, "EzCompiler", ez_compiler)
    monkeypatch.setattr(build.UpdaterService, "generate", lambda *_args: [])
    result = CliRunner().invoke(build.app, arguments)
    assert result.exit_code == 0, result.output
    config = ez_compiler.call_args.args[0]
    assert config.compiler == compiler
    assert option in config.compiler_options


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
