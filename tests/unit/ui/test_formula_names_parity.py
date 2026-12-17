"""Parity between the formula function names of the engine and of the UI.

The editor translates function names with ``web/js/formula-i18n.js``; the
engine accepts them through ``FUNCTION_NAMES``. A name added on one side only
would be shown in the editor yet refused at run time, or the reverse.
"""

import re

from flash_excel.core.steps.computed import FUNCTION_NAMES
from flash_excel.paths import PACKAGE_DIR

_FORMULA_JS = PACKAGE_DIR / "ui" / "web" / "js" / "formula-i18n.js"
_LOCALES = PACKAGE_DIR / "ui" / "web" / "js" / "locales"


def _ui_names() -> dict[str, str]:
    source = _FORMULA_JS.read_text(encoding="utf-8")
    return dict(re.findall(r"\{ name: '(\w+)', en: '(\w+)'", source))


def test_ui_and_engine_know_the_same_functions():
    assert _ui_names() == FUNCTION_NAMES


def test_every_function_is_described_in_both_languages():
    for locale in ("en", "fr"):
        source = (_LOCALES / f"{locale}.js").read_text(encoding="utf-8")
        for name in FUNCTION_NAMES:
            assert f"'fn.{name}.desc'" in source, (locale, name)
            assert f"'fn.{name}.example'" in source, (locale, name)
