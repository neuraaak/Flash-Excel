# ///////////////////////////////////////////////////////////////
# MIGRATION - One-shot moves of user data out of the install dir
# Project: flash-excel
# ///////////////////////////////////////////////////////////////

"""Recovery of user data left behind in the installation directory.

Up to 1.3.0, presets were written to ``{app}\\bin\\presets``. That directory is
replaced on every auto-update and removed on uninstall: everything in it is
living on borrowed time. On the first start of a recent version, whatever
survived is moved to ``Documents\\flash-excel\\presets``. A move, not a copy:
a legacy file left behind would be imported again on the next start, and bring
back a preset the user has deleted since.

Settings are not migrated: ``app.config.yaml`` used to be bundled, so it has
already been overwritten by its default version by the time this code runs.
There is nothing to save, and copying it would only copy defaults around.
"""

from __future__ import annotations

# ///////////////////////////////////////////////////////////////
# IMPORTS
# ///////////////////////////////////////////////////////////////
# Standard library imports
import filecmp
import os
import shutil
from pathlib import Path

# Local imports
from flash_excel.logs import log
from flash_excel.paths import LEGACY_PRESETS_DIR, PRESETS_DIR

# ///////////////////////////////////////////////////////////////
# FUNCTIONS
# ///////////////////////////////////////////////////////////////


def _move_preset(source: Path, target: Path) -> bool:
    """Move one legacy preset to its new location.

    The legacy file is removed only once an identical copy exists at the
    destination, whether it was just written or left by an earlier version. A
    destination with a different content is never touched.

    Args:
        source: Preset in the installation directory.
        target: Where it belongs, in the user's documents.

    Returns:
        bool: True when the preset was brought over, False when it was already
        there or when both files had to be kept.

    Raises:
        OSError: A file could not be read, written or removed.
    """
    copied = False
    if not target.exists():
        # Written next to the target, then renamed: an interrupted copy would
        # otherwise pass for a different preset on the next start.
        partial = target.with_name(f"{target.name}.partial")
        try:
            shutil.copy2(source, partial)
            os.replace(partial, target)
        finally:
            partial.unlink(missing_ok=True)
        copied = True
    if not filecmp.cmp(source, target, shallow=False):
        log(
            "WARNING",
            f"migration: {source} differs from {target}, both files are kept",
        )
        return copied
    source.unlink()
    return copied


def migrate_legacy_presets() -> int:
    """Move the presets left behind in the installation directory.

    A no-op when the legacy directory does not exist. A preset already present
    at the destination is never overwritten: the new location is authoritative.
    One failure is logged, keeps its legacy file and does not stop the others.

    Returns:
        int: Number of presets actually brought over.
    """
    if not LEGACY_PRESETS_DIR.is_dir():
        return 0

    migrated = 0
    # A failed migration must not keep the application from starting.
    try:
        PRESETS_DIR.mkdir(parents=True, exist_ok=True)
        for source in sorted(LEGACY_PRESETS_DIR.glob("*.toml")):
            try:
                migrated += _move_preset(source, PRESETS_DIR / source.name)
            except OSError as exc:
                log("WARNING", f"migration: {source} not moved: {exc}")
    except OSError as exc:
        log("WARNING", f"migration: {PRESETS_DIR} unavailable: {exc}")

    if migrated:
        log("INFO", f"migration: {migrated} preset(s) moved to {PRESETS_DIR}")
    return migrated


__all__ = ["migrate_legacy_presets"]
