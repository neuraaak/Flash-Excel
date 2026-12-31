# ///////////////////////////////////////////////////////////////
# TEST_DOCS_WIDGETS - Interactive widgets of the documentation
# ///////////////////////////////////////////////////////////////

"""The docs widgets match the application they describe.

The committed fragments must be current, and what the preset builder writes has
to load and run in Flash-Excel. The presets are rendered by the script of the
page itself, in Node.
"""

from __future__ import annotations

# ///////////////////////////////////////////////////////////////
# IMPORTS
# ///////////////////////////////////////////////////////////////
# Standard library imports
import json
import runpy
import shutil
import tomllib
from pathlib import Path
from typing import Any

# Third-party imports
import polars as pl
import pytest

# Local imports
from flash_excel.core.models import Preset
from flash_excel.core.pipeline import run_pipeline
from flash_excel.ui.api import FlashExcelAPI

# ///////////////////////////////////////////////////////////////
# CONSTANTS
# ///////////////////////////////////////////////////////////////

pytestmark = [
    pytest.mark.unit,
    pytest.mark.skipif(shutil.which("node") is None, reason="requires Node.js"),
]

ROOT = Path(__file__).parents[2]
WIDGETS = runpy.run_path(str(ROOT / ".scripts/dev/generate_docs_widgets.py"))
LOCALES = ["en", "fr"]
HOSTILE = 'it\'s "x" </script> é😀 \\ \t\x7f = [a]'

# A file each example can run on, by locale then use case.
_SAMPLES: dict[str, dict[str, dict[str, list[Any]]]] = {
    "en": {
        "report": {
            "Last Name": [" doe ", "smith", "smith"],
            "First Name": ["JANE", "bob", "bob"],
            "Department": [None, "IT", "IT"],
            "Status": ["A", "I", "A"],
            "Salary": [100, 200, 300],
        },
        "sales": {
            "Date": ["2026-01-31", "2026-02-28"],
            "Quantity": ["2", "300"],
            "Unit price": ["1.5", "20"],
        },
        "contacts": {
            "Name": ["Ann", "Ann B."],
            "E-mail address": [" ANN@x.org", "ann@x.org"],
            "Country": ["FR", "BE"],
        },
    },
    "fr": {
        "report": {
            "Nom": [" doe ", "smith", "smith"],
            "Prénom": ["JANE", "bob", "bob"],
            "Service": [None, "IT", "IT"],
            "Statut": ["A", "I", "A"],
            "Salaire": [100, 200, 300],
        },
        "sales": {
            "Date": ["2026-01-31", "2026-02-28"],
            "Quantité": ["2", "300"],
            "Prix unitaire": ["1.5", "20"],
        },
        "contacts": {
            "Nom": ["Ann", "Ann B."],
            "Adresse e-mail": [" ANN@x.org", "ann@x.org"],
            "Pays": ["FR", "BE"],
        },
    },
}

# ///////////////////////////////////////////////////////////////
# HELPERS
# ///////////////////////////////////////////////////////////////


def _render(
    locale: str, cases: list[dict[str, Any]]
) -> tuple[list[dict[str, str]], list[Preset]]:
    """Render presets as the page does, and load them as the application does."""
    rendered = WIDGETS["render_presets"](WIDGETS["build_model"](locale), cases)
    presets = [
        Preset.model_validate(tomllib.loads(item["preset"])) for item in rendered
    ]
    return rendered, presets


# ///////////////////////////////////////////////////////////////
# TESTS
# ///////////////////////////////////////////////////////////////


def test_committed_fragments_are_current() -> None:
    for path, expected in WIDGETS["render_all"]().items():
        assert path.read_text(encoding="utf-8") == expected, (
            f"{path.name} is out of date: run `uv run poe docs-widgets`"
        )


@pytest.mark.parametrize("locale", LOCALES)
def test_examples_run_on_a_matching_file(locale: str) -> None:
    use_cases = WIDGETS["build_model"](locale)["useCases"]
    rendered, presets = _render(locale, [case["values"] for case in use_cases])

    results = {}
    for use_case, item, preset in zip(use_cases, rendered, presets, strict=True):
        assert item["notes"] == ""
        assert [step.action for step in preset.steps] or use_case["id"] == "blank"
        if use_case["id"] != "blank":
            sample = pl.DataFrame(_SAMPLES[locale][use_case["id"]])
            results[use_case["id"]] = run_pipeline(sample, preset)

    assert results["report"].height == 2
    assert results["sales"]["Total"].to_list() == [6000.0, 3.0]
    assert results["contacts"].height == 1


@pytest.mark.parametrize("locale", LOCALES)
def test_every_choice_gives_a_valid_step(locale: str) -> None:
    model = WIDGETS["build_model"](locale)
    cases, expected = [], []
    for step in model["steps"]:
        answers: dict[str, Any] = {"steps": [step["action"]]}
        for field in step["fields"]:
            answers[field["name"]] = {
                "list": "a, b",
                "text": "x",
                "choice": field["value"],
                "flags": [choice["value"] for choice in field.get("choices", [])],
                "rows": [
                    [
                        column["choices"][-1]["value"] if "choices" in column else "a"
                        for column in field.get("columns", [])
                    ]
                ],
            }[field["kind"]]
        cases.append(answers)
        expected.append(step["action"])
        for field in step["fields"]:
            for choice in field.get("choices", []):
                value = (
                    [choice["value"]] if field["kind"] == "flags" else choice["value"]
                )
                cases.append(answers | {field["name"]: value})
                expected.append(step["action"])

    rendered, presets = _render(locale, cases)

    assert [item["notes"] for item in rendered] == [""] * len(cases)
    assert [[step.action for step in preset.steps] for preset in presets] == [
        [action] for action in expected
    ]


def test_any_text_survives_the_file() -> None:
    answers = {
        "name": HOSTILE,
        "steps": ["rename_columns", "filter_rows", "add_computed_column"],
        "rename_columns.mapping": [[HOSTILE, "b"], ["c", HOSTILE]],
        "filter_rows.conditions": [[HOSTILE, "eq", HOSTILE]],
        "add_computed_column.expression": [["t", HOSTILE]],
        "csv_separator": "\t",
        "csv_decimal_comma": True,
    }
    _, [preset] = _render("en", [answers])

    dumped = preset.model_dump()
    assert dumped["meta"]["name"] == HOSTILE
    assert dumped["meta"]["csv_separator"] == "\t"
    assert dumped["meta"]["csv_decimal_comma"] is True
    steps = {step["action"]: step for step in dumped["steps"]}
    assert steps["rename_columns"]["mapping"] == {HOSTILE: "b", "c": HOSTILE}
    assert steps["filter_rows"]["conditions"][0]["value"] == HOSTILE
    assert steps["add_computed_column"]["expression"] == HOSTILE


def test_unfinished_answers_are_reported() -> None:
    cases = [
        {"steps": ["filter_rows"], "filter_rows.conditions": [["a", "eq", ""]]},
        {"steps": ["drop_columns"]},
        {"steps": ["fill_nulls"], "fill_nulls.columns": "a", "fill_nulls.value": "0"},
    ]
    rendered, _ = _render("en", cases)

    assert "Filter rows" in rendered[0]["notes"]
    assert "Drop columns" in rendered[1]["notes"]
    assert "written as text" in rendered[2]["notes"]


@pytest.mark.parametrize(
    "name", ["Été 2026: ventes!", "  a__b - c  ", "???", "Rapport RH mensuel", "ﬁ_"]
)
def test_file_is_named_as_the_application_names_it(name: str) -> None:
    [rendered], _ = _render("en", [{"name": name, "steps": []}])
    assert rendered["file"] == f"{FlashExcelAPI._name_to_filename(name)}.toml"


def test_recorded_screens_exist() -> None:
    recording = json.loads((WIDGETS["DEMO"] / "recording.json").read_text("utf-8"))
    for locale in LOCALES:
        for screen in recording[locale]:
            assert (WIDGETS["DEMO"] / screen["image"]).is_file()
