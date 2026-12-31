#!/usr/bin/env python3
# ///////////////////////////////////////////////////////////////
# RECORD_DOCS_DEMO - Screenshots of the walkthrough in the docs
# ///////////////////////////////////////////////////////////////

"""Capture the application at work, for the walkthrough of the documentation.

The real web UI runs in a headless Chromium, on top of the real Python API: the
only stand-in is the native window, which pywebview needs a desktop for. A
sample file is loaded, a preset picked, previewed and run, in each language.

It writes, under ``docs/assets/demo/``, one image per screen and language, plus
``recording.json``: what each image shows and where the next click lands.
``generate_docs_widgets.py`` turns that into the pages' Markdown.

Usage:
    uv run poe docs-demo
    CHROMIUM=/path/to/chrome uv run poe docs-demo   # an installed browser
"""

from __future__ import annotations

# ///////////////////////////////////////////////////////////////
# IMPORTS
# ///////////////////////////////////////////////////////////////
# Standard library imports
import io
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path
from typing import Any

# ///////////////////////////////////////////////////////////////
# CONSTANTS
# ///////////////////////////////////////////////////////////////

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "src" / "flash_excel" / "ui" / "web"
OUTPUT = ROOT / "docs" / "assets" / "demo"
LOCALES = ("en", "fr")
VIEWPORT = {"width": 1180, "height": 720}

# Shown instead of the temporary folder the run really writes to.
_SHOWN_OUTPUT = r"C:\Users\you\Documents\flash-excel\output"

_SOURCE = {
    "en": (
        "hr_export.csv",
        "Last Name;First Name;Department;Salary;Status\n"
        "  martin ;  zoé;Sales;32000;A\n"
        "DURAND;paul;;41000;A\n"
        "petit;INÈS;Finance;38500;I\n"
        "moreau ;hugo;Sales;29500;A\n"
        "DURAND;paul;;41000;A\n"
        "leroy;jeanne;Finance;45200;A\n"
        "simon; louis;IT;39900;A\n",
    ),
    "fr": (
        "export_rh.csv",
        "Nom;Prénom;Service;Salaire;Statut\n"
        "  martin ;  zoé;Ventes;32000;A\n"
        "DURAND;paul;;41000;A\n"
        "petit;INÈS;Finance;38500;I\n"
        "moreau ;hugo;Ventes;29500;A\n"
        "DURAND;paul;;41000;A\n"
        "leroy;jeanne;Finance;45200;A\n"
        "simon; louis;Informatique;39900;A\n",
    ),
}

_PRESET = {
    "en": """\
[meta]
name = "Monthly HR report"

[[steps]]
action = "clean_text"
columns = ["Last Name", "First Name"]
ops = ["trim"]
case = "title"

[[steps]]
action = "fill_nulls"
columns = ["Department"]
value = "Unknown"

[[steps]]
action = "filter_rows"
conditions = [{ column = "Status", operator = "eq", value = "A" }]

[[steps]]
action = "deduplicate_rows"

[[steps]]
action = "sort_rows"
by = ["Department", "Salary"]
descending = [false, true]
""",
    "fr": """\
[meta]
name = "Rapport RH mensuel"

[[steps]]
action = "clean_text"
columns = ["Nom", "Prénom"]
ops = ["trim"]
case = "title"

[[steps]]
action = "fill_nulls"
columns = ["Service"]
value = "Inconnu"

[[steps]]
action = "filter_rows"
conditions = [{ column = "Statut", operator = "eq", value = "A" }]

[[steps]]
action = "deduplicate_rows"

[[steps]]
action = "sort_rows"
by = ["Service", "Salaire"]
descending = [false, true]
""",
}

# The page calls Python through this object, as it does in the application.
_BRIDGE = """
window.pywebview = { api: new Proxy({}, {
  get: (_target, method) => async (...args) => {
    const result = await window.callPython(method, args);
    if (method === "run_preset") setTimeout(() => { window.runStarted = true; });
    return result;
  },
}) };
"""


# ///////////////////////////////////////////////////////////////
# NATIVE WINDOW STAND-IN
# ///////////////////////////////////////////////////////////////


class _Window:
    """What the API asks of its pywebview window during a run."""

    def __init__(self, source: Path) -> None:
        self.source = source
        self.scripts: list[str] = []

    def create_file_dialog(self, *_args: Any, **_kwargs: Any) -> list[str]:
        return [str(self.source)]

    def evaluate_js(self, script: str) -> None:
        # Called from the run thread, while Playwright belongs to the main one.
        self.scripts.append(script)


def _show_output(script: str, output: Path) -> str:
    """Put the usual output folder in place of the temporary one."""
    real, shown = (json.dumps(text)[1:-1] for text in (str(output), _SHOWN_OUTPUT))
    separator = json.dumps(os.sep)[1:-1]
    return script.replace(real + separator, shown + r"\\").replace(real, shown)


# ///////////////////////////////////////////////////////////////
# RECORDING
# ///////////////////////////////////////////////////////////////


def _prepare_profile(locale: str, folder: Path) -> Path:
    """Create the sample file and the preset; return the sample file."""
    from flash_excel.paths import PRESETS_DIR

    name, content = _SOURCE[locale]
    source = folder / name
    source.write_text(content, encoding="utf-8")
    shutil.rmtree(PRESETS_DIR, ignore_errors=True)
    PRESETS_DIR.mkdir(parents=True)
    (PRESETS_DIR / "report.toml").write_text(_PRESET[locale], encoding="utf-8")
    return source


def _save_image(page: Any, path: Path) -> None:
    from PIL import Image

    image = Image.open(io.BytesIO(page.screenshot()))
    image.save(path, "WEBP", quality=82, method=6)


def _record_locale(browser: Any, locale: str, folder: Path) -> list[dict[str, Any]]:
    """Play the scenario in one language and return its steps."""
    import webview

    from flash_excel.ui.api import FlashExcelAPI

    source = _prepare_profile(locale, folder)
    window = _Window(source)
    webview.windows[:] = [window]
    webview.active_window = lambda: window
    api = FlashExcelAPI()
    appearance = api.get_app_config()["data"]["appearance"]
    api.save_app_config(appearance["palette"], "dark", locale)
    output = folder / "output"

    def call_python(method: str, args: list[Any]) -> Any:
        if method in {"check_update", "check_release"}:
            # The network has no place in a recording.
            return {"ok": True, "data": {"available": False, "newer": False}}
        if method == "get_default_output_folder":
            return {"ok": True, "data": {"folder": _SHOWN_OUTPUT}}
        if method == "run_preset":
            args[2]["folder"] = str(output)
        result = getattr(api, method)(*args)
        if method == "run_preset":
            api._run_thread.join()
        return result

    context = browser.new_context(
        viewport=VIEWPORT, device_scale_factor=1.5, reduced_motion="reduce"
    )
    page = context.new_page()
    page.set_default_timeout(10_000)
    errors: list[str] = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.expose_function("callPython", call_python)
    page.add_init_script(_BRIDGE)
    page.goto((WEB / "index.html").as_uri())

    steps: list[dict[str, Any]] = []

    def capture(name: str, target: str | None) -> None:
        """Save the screen, with the place of the next click."""
        image = f"{name}.{locale}.webp"
        # Back to a screen already saved: only the click differs.
        if all(step["image"] != image for step in steps):
            page.wait_for_timeout(400)
            _save_image(page, OUTPUT / image)
        step: dict[str, Any] = {"image": image}
        if target:
            box = page.locator(target).first.bounding_box()
            step["click"] = [
                round(100 * (box["x"] + box["width"] / 2) / VIEWPORT["width"], 1),
                round(100 * (box["y"] + box["height"] / 2) / VIEWPORT["height"], 1),
            ]
        steps.append(step)

    page.wait_for_selector(".dropzone")
    capture("start", ".dropzone")

    page.click(".dropzone")
    page.wait_for_selector(".file-row")
    capture("loaded", ".rp-card select")

    page.select_option(".rp-card select", index=1)
    page.wait_for_selector(".pb-ops")
    capture("preset", ".preview-button")

    page.click(".preview-button")
    page.wait_for_selector(".preview-table")
    capture("preview", ".preview-dialog .icon-btn")

    page.click(".preview-dialog .icon-btn")
    capture("preset", ".run-go")

    page.click(".run-go")
    page.wait_for_function("window.runStarted")
    for script in window.scripts:
        page.evaluate(_show_output(script, output))
    page.wait_for_selector(".status-badge.done")
    capture("done", None)

    context.close()
    if errors:
        raise RuntimeError(f"The page reported errors: {errors}")
    return steps


def main() -> None:
    """Record every language into ``docs/assets/demo/``."""
    # Before the first import of flash_excel, which reads them once.
    profile = Path(tempfile.mkdtemp(prefix="flash-excel-demo-"))
    for variable in ("APPDATA", "LOCALAPPDATA", "HOME", "USERPROFILE"):
        os.environ[variable] = str(profile)
    if sys.platform == "win32":
        # "Documents" comes from the registry there, not from the profile.
        import flash_excel.paths as paths

        paths.PRESETS_DIR = profile / "presets"

    from playwright.sync_api import sync_playwright

    OUTPUT.mkdir(parents=True, exist_ok=True)
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get("CHROMIUM") or None,
                # The UI loads its modules from disk, as in the application.
                args=["--allow-file-access-from-files"],
            )
            recording = {
                locale: _record_locale(browser, locale, profile) for locale in LOCALES
            }
            browser.close()
    finally:
        shutil.rmtree(profile, ignore_errors=True)
    (OUTPUT / "recording.json").write_text(
        json.dumps(recording, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    print(f"Recorded {sum(map(len, recording.values()))} screens")


if __name__ == "__main__":
    main()
