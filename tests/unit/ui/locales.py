"""Read the interface's translations the way the interface names them."""

import json
from pathlib import Path

from flash_excel.paths import PACKAGE_DIR

WEB_JS = PACKAGE_DIR / "ui" / "web" / "js"
LOCALES_DIR = WEB_JS / "i18n" / "locales"


def _flatten(messages: dict, prefix: str = "") -> dict[str, str]:
    flat: dict[str, str] = {}
    for key, value in messages.items():
        if isinstance(value, dict):
            flat |= _flatten(value, f"{prefix}{key}.")
        else:
            flat[prefix + key] = value
    return flat


def load_translations(locale: str) -> dict[str, str]:
    """Return ``{"nav.settings": "Settings", ...}`` for a language."""
    path: Path = LOCALES_DIR / f"{locale}.json"
    return _flatten(json.loads(path.read_text(encoding="utf-8")))
