"""The suite must never read or write the real user profile (see conftest.py)."""

import os
from pathlib import Path

from flash_excel import paths


def test_user_settings_and_logs_live_under_the_test_profile():
    roaming = Path(os.environ["APPDATA"])
    local = Path(os.environ["LOCALAPPDATA"])
    root = roaming.parent

    assert root.name.startswith("flash-excel-tests-")
    assert local.parent == root
    for path in (paths.USER_CONFIG_DIR, paths.APP_CONFIG, paths.THEMES_CONFIG):
        assert path.is_relative_to(roaming)
    for path in (paths.USER_DATA_DIR, paths.LOG_DIR, paths.LOG_FILE):
        assert path.is_relative_to(local)
