"""The packaged application is recognised whatever compiler built it."""

from __future__ import annotations

import sys
from pathlib import Path

import flash_excel.paths as paths


def test_source_run_is_not_packaged(monkeypatch):
    monkeypatch.setattr(sys, "frozen", False, raising=False)
    assert paths.packaged_executable() is None
    assert (paths._get_base_dir() / "pyproject.toml").is_file()


def test_pyinstaller_build(monkeypatch, tmp_path):
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    monkeypatch.setattr(sys, "_MEIPASS", str(tmp_path), raising=False)
    monkeypatch.setattr(sys, "executable", str(tmp_path / "Flash-Excel.exe"))
    assert paths.packaged_executable() == tmp_path / "Flash-Excel.exe"
    assert paths._get_base_dir() == tmp_path


def test_nuitka_build(monkeypatch, tmp_path):
    # Nuitka leaves sys.frozen unset; its sys.executable can name a python
    # that is not in the bundle.
    monkeypatch.setitem(vars(paths), "__compiled__", object())
    monkeypatch.setattr(sys, "executable", str(Path("missing") / "python.exe"))
    monkeypatch.setattr(sys, "argv", [str(tmp_path / "Flash-Excel.exe"), "--debug"])
    assert paths.packaged_executable() == tmp_path / "Flash-Excel.exe"
    assert paths._get_base_dir() == tmp_path
