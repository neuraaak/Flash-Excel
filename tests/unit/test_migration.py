"""Tests for the recovery of presets left behind in the install directory."""

from __future__ import annotations

import pytest

import flash_excel.migration as migration
from flash_excel.presets import delete_preset


@pytest.fixture
def folders(monkeypatch, tmp_path):
    """An existing legacy folder and a new location that does not exist yet."""
    legacy = tmp_path / "bin" / "presets"
    legacy.mkdir(parents=True)
    target = tmp_path / "documents" / "presets"
    monkeypatch.setattr(migration, "LEGACY_PRESETS_DIR", legacy)
    monkeypatch.setattr(migration, "PRESETS_DIR", target)
    return legacy, target


@pytest.fixture
def logged(monkeypatch):
    messages = []
    monkeypatch.setattr(migration, "log", lambda *entry: messages.append(entry))
    return messages


def test_migrate_without_legacy_dir_does_nothing(folders):
    legacy, target = folders
    legacy.rmdir()

    assert migration.migrate_legacy_presets() == 0
    assert not target.exists()


def test_migrate_moves_toml_presets_only(folders):
    legacy, target = folders
    (legacy / "rh.toml").write_text("name = 'rh'", encoding="utf-8")
    (legacy / "notes.txt").write_text("ignore", encoding="utf-8")

    assert migration.migrate_legacy_presets() == 1
    assert [path.name for path in target.iterdir()] == ["rh.toml"]
    assert (target / "rh.toml").read_text(encoding="utf-8") == "name = 'rh'"
    assert [path.name for path in legacy.iterdir()] == ["notes.txt"]


def test_migrate_removes_the_copies_left_by_earlier_versions(folders):
    legacy, target = folders
    target.mkdir(parents=True)
    for folder in folders:
        (folder / "rh.toml").write_text("same", encoding="utf-8")

    assert migration.migrate_legacy_presets() == 0
    assert (target / "rh.toml").read_text(encoding="utf-8") == "same"
    assert not (legacy / "rh.toml").exists()


def test_migrate_keeps_and_reports_different_contents(folders, logged):
    legacy, target = folders
    target.mkdir(parents=True)
    # Same length: a comparison on size and date alone could miss it.
    (legacy / "rh.toml").write_text("ancien.", encoding="utf-8")
    (target / "rh.toml").write_text("courant", encoding="utf-8")

    assert migration.migrate_legacy_presets() == 0
    assert (target / "rh.toml").read_text(encoding="utf-8") == "courant"
    assert (legacy / "rh.toml").read_text(encoding="utf-8") == "ancien."
    assert [level for level, _ in logged] == ["WARNING"]
    assert "differs" in logged[0][1]


def test_failed_copy_keeps_the_legacy_file_and_moves_the_others(
    folders, logged, monkeypatch
):
    legacy, target = folders
    for name in ("a.toml", "b.toml"):
        (legacy / name).write_text(name, encoding="utf-8")
    copy = migration.shutil.copy2

    def failing_copy(source, destination):
        if source.name == "a.toml":
            # A full disk leaves a truncated file behind.
            destination.write_text("a", encoding="utf-8")
            raise OSError("disk full")
        return copy(source, destination)

    monkeypatch.setattr(migration.shutil, "copy2", failing_copy)

    assert migration.migrate_legacy_presets() == 1
    assert [path.name for path in legacy.iterdir()] == ["a.toml"]
    assert (legacy / "a.toml").read_text(encoding="utf-8") == "a.toml"
    assert [path.name for path in target.iterdir()] == ["b.toml"]
    assert "disk full" in logged[0][1]


def test_unavailable_destination_does_not_stop_the_startup(folders, logged):
    legacy, target = folders
    (legacy / "rh.toml").write_text("rh", encoding="utf-8")
    target.parent.write_text("a file, not a folder", encoding="utf-8")

    assert migration.migrate_legacy_presets() == 0
    assert (legacy / "rh.toml").exists()
    assert [level for level, _ in logged] == ["WARNING"]


def test_deleted_preset_does_not_come_back_on_the_next_start(folders):
    legacy, target = folders
    (legacy / "rh.toml").write_text("rh", encoding="utf-8")
    migration.migrate_legacy_presets()

    delete_preset(target / "rh.toml")

    assert migration.migrate_legacy_presets() == 0
    assert list(target.iterdir()) == []
