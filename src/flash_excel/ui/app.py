"""PyWebView application entry point for flash-excel."""

from __future__ import annotations

import os
import sys
from pathlib import Path

# Must be set before webview is imported to take effect. pywebview's stdlib
# records are picked up by the ezplog bridge (hook_logger) and land in the
# same file as the application logs.
os.environ.setdefault("PYWEBVIEW_LOG", "WARNING")

import webview  # type: ignore[import-untyped]  # noqa: E402
from webview.dom import DOMEventHandler  # type: ignore[import-untyped]  # noqa: E402

from flash_excel.config import consume_installer_locale
from flash_excel.logs import log, setup_logging
from flash_excel.migration import migrate_legacy_presets
from flash_excel.paths import PROJECT_ROOT, USER_CONFIG_DIR
from flash_excel.ui.api import FlashExcelAPI

_WEB_DIR = Path(__file__).parent / "web"
_ICON = PROJECT_ROOT / "assets" / "branding" / "favicon.ico"


def run() -> None:
    """Launch the flash-excel desktop window via PyWebView."""
    debug = "--debug" in sys.argv
    setup_logging(debug=debug)
    log("INFO", "starting")
    migrate_legacy_presets()
    consume_installer_locale()
    api = FlashExcelAPI()

    window = webview.create_window(
        title="Flash-Excel",
        url=(_WEB_DIR / "index.html").as_uri(),
        js_api=api,
        width=1280,
        height=800,
        min_size=(900, 600),
        background_color="#161a20",
    )
    # create_window only returns None when called off the main thread after
    # webview.start(), which never happens here.
    if window is None:
        raise RuntimeError("pywebview could not create the main window")

    # Bound to the static #drop-overlay of index.html rather than to the body.
    # pywebview serialises the whole event, DOM target included, before
    # relaying it, so on the body every drop copied the entire page. The
    # overlay sits outside the Vue app, so the binding survives re-renders, and
    # it holds a single icon and label. dragover is handled in index.html in
    # plain JS: through pywebview it cost one serialised round trip to Python
    # every few milliseconds while a file hovered, which made the window stutter.
    def _bind_drop() -> None:
        overlay = window.dom.get_element("#drop-overlay")
        if overlay is None:
            log("ERROR", "drop overlay missing from index.html; drag and drop is off")
            return
        # ty: Event.__iadd__ only declares a plain Callable, not the
        # DOMEventHandler it also accepts.
        overlay.events.drop += DOMEventHandler(  # ty: ignore[unsupported-operator]
            api.on_file_drop, prevent_default=True
        )

    window.events.loaded += _bind_drop

    webview.start(
        debug=debug,
        icon=str(_ICON),
        private_mode=False,
        storage_path=str(USER_CONFIG_DIR / "webview"),
    )
