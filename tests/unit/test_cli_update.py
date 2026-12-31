"""Manual updates keep diagnostics visible and require the Rust installer."""

import logging
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from eztuf.exceptions import RepositoryError
from rich.text import Text

from flash_excel.cli import main


@pytest.fixture
def updater(monkeypatch):
    client = SimpleNamespace(
        check_for_updates=Mock(return_value=SimpleNamespace(version="1.6.0")),
        download_and_apply_update=Mock(side_effect=SystemExit(0)),
    )
    generated = SimpleNamespace(
        UPDATER_GUI=True,
        GUI_THEME="system",
        GUI_ACCENT="#96CD32",
        GUI_LANGUAGE="system",
        GUI_LAYOUT="compact",
        GUI_BUTTONS="square",
        GUI_BACKGROUND="orbits",
        GUI_ICON="eztuf/bin/x86_64-pc-windows-msvc/icon.png",
        VERSION="1.5.99",
        UPDATE_URL="https://updates.example.test/flash-excel",
        _make_client=Mock(return_value=client),
    )
    monkeypatch.setitem(sys.modules, "update", generated)
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setattr("flash_excel.cli._attach_console", lambda: None)
    monkeypatch.setattr("flash_excel.cli.setup_logging", lambda **_kwargs: None)
    monkeypatch.setattr(
        "eztuf.get_updater_path", lambda **_kwargs: Path("bundle/eztuf-updater-gui.exe")
    )
    return generated, client


def test_update_requires_a_packaged_application(monkeypatch, capsys):
    monkeypatch.setattr(sys, "frozen", False, raising=False)
    assert main(["update"]) == 1
    assert "require the installed application" in capsys.readouterr().err


def test_update_help_never_checks_or_installs(updater, capsys):
    generated, _client = updater
    assert main(["update", "--help"]) == 0
    assert "--debug" in Text.from_ansi(capsys.readouterr().out).plain
    generated._make_client.assert_not_called()


def test_update_shows_progress_and_hands_off_to_rust(updater, capsys):
    generated, client = updater

    def install(**kwargs):
        progress = kwargs["progress_hook"]
        progress(bytes_downloaded=50, bytes_expected=100)
        progress(bytes_downloaded=50, bytes_expected=100)
        progress(bytes_downloaded=100, bytes_expected=100)
        raise SystemExit(0)

    client.download_and_apply_update.side_effect = install
    assert main(["update"]) == 0
    output = capsys.readouterr().out
    assert "Current version: 1.5.99" in output
    assert generated.UPDATE_URL in output
    assert "Update available: 1.6.0" in output
    assert output.count("Download: 50%") == 1
    assert "Download: 100%" in output
    assert "Rust updater accepted" in output
    options = client.download_and_apply_update.call_args.kwargs
    assert options["gui"] is True
    assert options["gui_fallback"] is False
    assert options["gui_theme"] == generated.GUI_THEME
    assert options["gui_accent"] == generated.GUI_ACCENT
    assert options["gui_language"] == generated.GUI_LANGUAGE
    assert options["gui_layout"] == generated.GUI_LAYOUT
    assert options["gui_buttons"] == generated.GUI_BUTTONS
    assert options["gui_background"] == generated.GUI_BACKGROUND
    assert options["gui_icon"] == Path("bundle/icon.png")
    assert options["restart_command"] == [sys.executable]
    assert options["skip_confirmation"] is True


def test_update_reports_no_new_version_without_installing(updater, capsys):
    _generated, client = updater
    client.check_for_updates.return_value = None
    assert main(["update"]) == 0
    assert "is up to date" in capsys.readouterr().out
    client.download_and_apply_update.assert_not_called()


@pytest.mark.parametrize("phase", ["bootstrap", "check", "install"])
def test_update_surfaces_network_signature_and_installer_errors(phase, updater, capsys):
    generated, client = updater
    operation = {
        "bootstrap": generated._make_client,
        "check": client.check_for_updates,
        "install": client.download_and_apply_update,
    }[phase]
    operation.side_effect = RuntimeError(
        f"{phase}: proxy, certificate or signature error"
    )
    assert main(["update"]) == 1
    output = capsys.readouterr()
    assert f"{phase}: proxy, certificate or signature error" in output.err
    assert "is up to date" not in output.out


def test_repository_error_stops_manual_update(updater, capsys):
    _generated, client = updater
    client.check_for_updates.side_effect = RepositoryError("Invalid metadata")
    assert main(["update"]) == 1
    output = capsys.readouterr()
    assert "Invalid metadata" in output.err
    assert "is up to date" not in output.out
    client.download_and_apply_update.assert_not_called()


@pytest.mark.parametrize("exit_early", [False, True])
def test_failed_metadata_refresh_is_never_reported_as_up_to_date(
    exit_early, updater, capsys
):
    _generated, client = updater

    def failed_check():
        logging.getLogger("eztuf.client").warning(
            "Cannot refresh metadata: proxy failure"
        )
        if exit_early:
            raise SystemExit()
        return None

    client.check_for_updates.side_effect = failed_check
    assert main(["update"]) == 1
    output = capsys.readouterr()
    assert "proxy failure" in output.out
    assert "is up to date" not in output.out
    client.download_and_apply_update.assert_not_called()


def test_update_without_a_rust_handoff_is_a_failure(updater, capsys):
    _generated, client = updater
    client.download_and_apply_update.side_effect = None
    assert main(["update"]) == 1
    assert "cancelled or failed" in capsys.readouterr().err


def test_update_rejects_builds_without_the_rust_gui(updater, capsys):
    generated, client = updater
    generated.UPDATER_GUI = False
    assert main(["update"]) == 1
    assert "does not enable the native Rust updater" in capsys.readouterr().err
    client.check_for_updates.assert_not_called()


def test_update_debug_diagnostics_restore_logging_afterwards(updater, capsys):
    _generated, client = updater
    logger = logging.getLogger("eztuf")
    previous = logger.level, logger.propagate, list(logger.handlers)

    def checked():
        logging.getLogger("eztuf.client").debug("Checking signed metadata")
        return None

    client.check_for_updates.side_effect = checked
    assert main(["update", "--debug"]) == 0
    assert "DEBUG: Checking signed metadata" in capsys.readouterr().out
    assert (logger.level, logger.propagate, logger.handlers) == previous
