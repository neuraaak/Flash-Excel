from pathlib import Path

from flash_excel.core.models import DropColumnsStep, Preset, PresetMeta
from flash_excel.paths import DEFAULT_OUTPUT_DIR
from flash_excel.presets.store import save_preset
from flash_excel.ui.api import FlashExcelAPI


def test_resolve_keeps_extension():
    path, _ = FlashExcelAPI._resolve_output_path(
        "/data/clients.xlsx",
        {"format": "keep", "folder": "./output/", "pattern": "{name}_clean"},
    )
    assert path.endswith("clients_clean.xlsx")


def test_resolve_changes_extension():
    path, _ = FlashExcelAPI._resolve_output_path(
        "/data/clients.xlsx",
        {"format": "csv", "folder": "./output/", "pattern": "{name}_clean"},
    )
    assert path.endswith("clients_clean.csv")


def test_resolve_custom_pattern():
    path, _ = FlashExcelAPI._resolve_output_path(
        "/data/export_2024.xlsx",
        {"format": "keep", "folder": "/out/", "pattern": "processed_{name}"},
    )
    assert "processed_export_2024" in path


def test_resolve_output_format_returned():
    path, fmt = FlashExcelAPI._resolve_output_path(
        "/data/clients.xlsx",
        {"format": "parquet", "folder": "./out/", "pattern": "{name}"},
    )
    assert fmt == "parquet"
    assert path.endswith(".parquet")


def test_resolve_keep_format_resolves_to_the_source_extension():
    """``write_dataframe`` rejects 'keep', so it must never leak out of here."""
    _, fmt = FlashExcelAPI._resolve_output_path(
        "/data/clients.csv",
        {"format": "keep", "folder": "/out/", "pattern": "{name}"},
    )
    assert fmt == "csv"


def test_resolve_anchors_a_relative_folder_outside_the_install_dir():
    """A relative folder must never resolve against the working directory."""
    path, _ = FlashExcelAPI._resolve_output_path(
        "/data/clients.xlsx",
        {"format": "keep", "folder": "./output/", "pattern": "{name}_clean"},
    )
    resolved = Path(path)
    assert resolved.is_absolute()
    assert DEFAULT_OUTPUT_DIR in resolved.parents


def test_resolve_falls_back_to_the_default_folder_when_none_is_set():
    path, _ = FlashExcelAPI._resolve_output_path(
        "/data/clients.xlsx",
        {"format": "keep", "folder": "", "pattern": "{name}_clean"},
    )
    assert Path(path).parent == DEFAULT_OUTPUT_DIR


def test_resolve_keeps_an_absolute_folder_untouched(tmp_path):
    path, _ = FlashExcelAPI._resolve_output_path(
        "/data/clients.xlsx",
        {"format": "keep", "folder": str(tmp_path), "pattern": "{name}_clean"},
    )
    assert Path(path).parent == tmp_path


def test_run_worker_reports_progress_and_writes_the_processed_data(
    monkeypatch, tmp_path
):
    source = tmp_path / "source.csv"
    source.write_text("name;temporary\nAda;remove\n", encoding="utf-8")
    preset_path = tmp_path / "preset.toml"
    save_preset(
        Preset(
            meta=PresetMeta(name="Test"),
            steps=[DropColumnsStep(action="drop_columns", columns=["temporary"])],
        ),
        preset_path,
    )
    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    writes: list[tuple[list[str], Path, str, str, str, bool]] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))
    monkeypatch.setattr("flash_excel.ui.api.load_app_config", lambda: {"locale": "en"})
    monkeypatch.setattr(
        "flash_excel.io.writer.write_dataframe",
        lambda df, path, fmt, locale, separator, decimal_comma: writes.append(
            (df.columns, path, fmt, locale, separator, decimal_comma)
        ),
    )
    monkeypatch.setattr(
        "flash_excel.ui.api.resolve_csv_output", lambda _csv_config: (";", True)
    )

    api._run_worker(
        str(preset_path),
        [str(source)],
        {"format": "csv", "folder": str(tmp_path), "pattern": "{name}_clean"},
    )

    assert (
        "step",
        {"step_index": 0, "step_name": "drop_columns", "rows_in": 1, "rows_out": 1},
    ) in events
    assert [e for e, _ in events][-2:] == ["done", "batch_done"]
    assert events[-1][1]["succeeded"] == events[-1][1]["total"] == 1
    assert writes == [(["name"], tmp_path / "source_clean.csv", "csv", "en", ";", True)]


def test_run_worker_processes_every_file_and_stamps_its_index(monkeypatch, tmp_path):
    """A batch writes one output per source, each event tagged with its row."""
    sources = []
    for name in ("a", "b"):
        source = tmp_path / f"{name}.csv"
        source.write_text("name;temporary\nAda;remove\n", encoding="utf-8")
        sources.append(str(source))
    preset_path = tmp_path / "preset.toml"
    save_preset(
        Preset(
            meta=PresetMeta(name="Test"),
            steps=[DropColumnsStep(action="drop_columns", columns=["temporary"])],
        ),
        preset_path,
    )
    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    writes: list[Path] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))
    monkeypatch.setattr("flash_excel.ui.api.load_app_config", lambda: {"locale": "en"})
    monkeypatch.setattr(
        "flash_excel.io.writer.write_dataframe",
        lambda _df, path, *_args, **_kwargs: writes.append(path),
    )

    api._run_worker(
        str(preset_path),
        sources,
        {"format": "csv", "folder": str(tmp_path), "pattern": "{name}_clean"},
    )

    assert writes == [tmp_path / "a_clean.csv", tmp_path / "b_clean.csv"]
    assert len([event for event, _ in events if event == "done"]) == 2
    assert events[-1][1]["succeeded"] == 2


def test_a_failing_file_does_not_cancel_the_batch_under_skip(monkeypatch, tmp_path):
    """The default error mode keeps going: one locked file must not end a run."""
    broken = tmp_path / "broken.csv"
    broken.write_text("name\nAda\n", encoding="utf-8")
    good = tmp_path / "good.csv"
    good.write_text("name;temporary\nAda;remove\n", encoding="utf-8")
    preset_path = tmp_path / "preset.toml"
    save_preset(
        Preset(
            meta=PresetMeta(name="Test"),
            steps=[DropColumnsStep(action="drop_columns", columns=["temporary"])],
        ),
        preset_path,
    )
    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    writes: list[Path] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))
    monkeypatch.setattr("flash_excel.ui.api.load_app_config", lambda: {"locale": "en"})
    monkeypatch.setattr(
        "flash_excel.io.writer.write_dataframe",
        lambda _df, path, *_args, **_kwargs: writes.append(path),
    )

    api._run_worker(
        str(preset_path),
        [str(broken), str(good)],
        {
            "format": "csv",
            "folder": str(tmp_path),
            "pattern": "{name}_clean",
            "error_mode": "skip",
        },
    )

    assert writes == [tmp_path / "good_clean.csv"]
    assert events[-1][0] == "batch_done"
    assert (events[-1][1]["succeeded"], events[-1][1]["total"]) == (1, 2)


def test_error_mode_stop_ends_the_batch_at_the_first_failure(monkeypatch, tmp_path):
    broken = tmp_path / "broken.csv"
    broken.write_text("name\nAda\n", encoding="utf-8")
    good = tmp_path / "good.csv"
    good.write_text("name;temporary\nAda;remove\n", encoding="utf-8")
    preset_path = tmp_path / "preset.toml"
    save_preset(
        Preset(
            meta=PresetMeta(name="Test"),
            steps=[DropColumnsStep(action="drop_columns", columns=["temporary"])],
        ),
        preset_path,
    )
    api = FlashExcelAPI()
    writes: list[Path] = []
    monkeypatch.setattr(api, "_push", lambda *_args: None)
    monkeypatch.setattr("flash_excel.ui.api.load_app_config", lambda: {"locale": "en"})
    monkeypatch.setattr(
        "flash_excel.io.writer.write_dataframe",
        lambda _df, path, *_args, **_kwargs: writes.append(path),
    )

    api._run_worker(
        str(preset_path),
        [str(broken), str(good)],
        {
            "format": "csv",
            "folder": str(tmp_path),
            "pattern": "{name}_clean",
            "error_mode": "stop",
        },
    )

    assert writes == []


def test_push_stamps_the_file_being_processed(monkeypatch):
    """Every event must say which queue row it belongs to."""
    api = FlashExcelAPI()
    sent: list[str] = []
    monkeypatch.setattr(
        "flash_excel.ui.api.webview.windows",
        [type("W", (), {"evaluate_js": staticmethod(sent.append)})()],
    )

    api._file_index = 2
    api._push("done", {"rows_out": 7})

    assert '"file_index": 2' in sent[0]
    assert '"rows_out": 7' in sent[0]


def test_on_file_drop_loads_the_real_paths(monkeypatch, tmp_path):
    """The browser's File objects carry no path; pywebview resolves them."""
    first = tmp_path / "a.csv"
    first.write_text("name;value\nAda;1\n", encoding="utf-8")
    second = tmp_path / "b.csv"
    second.write_text("name;value\nGrace;2\n", encoding="utf-8")

    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))

    api.on_file_drop(
        {
            "dataTransfer": {
                "files": [
                    {"name": "a.csv", "pywebviewFullPath": str(first)},
                    {"name": "b.csv", "pywebviewFullPath": str(second)},
                ]
            }
        }
    )

    assert [event for event, _ in events] == ["files_dropped", "file_schema"]
    files = events[0][1]["files"]
    assert [f["file_name"] for f in files] == ["a.csv", "b.csv"]
    # The rows go out before any file is read, so the queue shows at once.
    assert [f["columns"] for f in files] == [[], []]
    # Then only the first is read in full: it feeds the step editors.
    loaded = events[1][1]["file"]
    assert loaded["path"] == files[0]["path"]
    assert loaded["columns"] == ["name", "value"]


def test_on_file_drop_rejects_an_unreadable_first_file(monkeypatch, tmp_path):
    """A file that fails to read gives its place to the next one."""
    broken = tmp_path / "broken.xlsx"
    broken.write_bytes(b"not a workbook")
    good = tmp_path / "b.csv"
    good.write_text("name\nAda\n", encoding="utf-8")

    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))

    api.on_file_drop(
        {
            "dataTransfer": {
                "files": [
                    {"name": "broken.xlsx", "pywebviewFullPath": str(broken)},
                    {"name": "b.csv", "pywebviewFullPath": str(good)},
                ]
            }
        }
    )

    assert [event for event, _ in events] == [
        "files_dropped",
        "file_rejected",
        "file_schema",
    ]
    assert events[1][1]["path"] == str(broken)
    assert events[2][1]["file"]["file_name"] == "b.csv"


def test_on_file_drop_skips_what_it_cannot_read(monkeypatch, tmp_path):
    """Dragging a folder's contents catches stray files; they must not fail it."""
    good = tmp_path / "a.csv"
    good.write_text("name\nAda\n", encoding="utf-8")
    stray = tmp_path / "notes.txt"
    stray.write_text("hello", encoding="utf-8")

    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))

    api.on_file_drop(
        {
            "dataTransfer": {
                "files": [
                    {"name": "notes.txt", "pywebviewFullPath": str(stray)},
                    {"name": "a.csv", "pywebviewFullPath": str(good)},
                ]
            }
        }
    )

    assert [f["file_name"] for f in events[0][1]["files"]] == ["a.csv"]


def test_on_file_drop_ignores_a_drop_without_resolved_paths(monkeypatch):
    """A drag from inside the page carries no pywebviewFullPath."""
    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))

    api.on_file_drop({"dataTransfer": {"files": [{"name": "a.csv"}]}})

    assert events == []


def _drop_temporary_preset(tmp_path: Path) -> Path:
    preset_path = tmp_path / "preset.toml"
    save_preset(
        Preset(
            meta=PresetMeta(name="Test"),
            steps=[DropColumnsStep(action="drop_columns", columns=["temporary"])],
        ),
        preset_path,
    )
    return preset_path


def test_run_refuses_an_output_that_would_overwrite_a_source(monkeypatch, tmp_path):
    """Source folder, {name} pattern and keep format: the output is the source."""
    source = tmp_path / "source.csv"
    source.write_text("name;temporary\nAda;remove\n", encoding="utf-8")
    original = source.read_bytes()
    preset_path = _drop_temporary_preset(tmp_path)
    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    monkeypatch.setattr(api, "_push", lambda event, data: events.append((event, data)))
    monkeypatch.setattr("flash_excel.ui.api.load_app_config", lambda: {"locale": "en"})

    api._run_worker(
        str(preset_path),
        [str(source)],
        {"format": "keep", "folder": str(tmp_path), "pattern": "{name}"},
    )

    assert source.read_bytes() == original
    errors = [data for event, data in events if event == "error"]
    assert errors
    assert errors[0]["fatal"] is True
    assert "would overwrite the source file" in errors[0]["message"]
    assert "done" not in [event for event, _ in events]
    assert events[-1][1]["succeeded"] == 0


def test_run_refuses_an_output_that_would_overwrite_a_later_source(
    monkeypatch, tmp_path
):
    """File a's output must not replace b, another file of the same batch."""
    a = tmp_path / "a.csv"
    b = tmp_path / "a_clean.csv"
    for path in (a, b):
        path.write_text("name;temporary\nAda;remove\n", encoding="utf-8")
    preset_path = _drop_temporary_preset(tmp_path)
    api = FlashExcelAPI()
    writes: list[Path] = []
    monkeypatch.setattr(api, "_push", lambda *_args: None)
    monkeypatch.setattr("flash_excel.ui.api.load_app_config", lambda: {"locale": "en"})
    monkeypatch.setattr(
        "flash_excel.io.writer.write_dataframe",
        lambda _df, path, *_args, **_kwargs: writes.append(path),
    )

    api._run_worker(
        str(preset_path),
        [str(a), str(b)],
        {"format": "csv", "folder": str(tmp_path), "pattern": "{name}_clean"},
    )

    assert writes == [tmp_path / "a_clean_clean.csv"]


def test_stop_requested_during_the_last_step_prevents_the_write(monkeypatch, tmp_path):
    source = tmp_path / "source.csv"
    source.write_text("name;temporary\nAda;remove\n", encoding="utf-8")
    preset_path = _drop_temporary_preset(tmp_path)
    api = FlashExcelAPI()
    events: list[tuple[str, dict]] = []
    writes: list[Path] = []

    def push(event: str, data: dict) -> None:
        events.append((event, data))
        if event == "step":  # The stop click lands while the last step runs.
            api.stop_run()

    monkeypatch.setattr(api, "_push", push)
    monkeypatch.setattr("flash_excel.ui.api.load_app_config", lambda: {"locale": "en"})
    monkeypatch.setattr(
        "flash_excel.io.writer.write_dataframe",
        lambda _df, path, *_args, **_kwargs: writes.append(path),
    )

    api._run_worker(
        str(preset_path),
        [str(source)],
        {"format": "csv", "folder": str(tmp_path), "pattern": "{name}_clean"},
    )

    assert writes == []
    names = [event for event, _ in events]
    assert "done" not in names
    assert ("log", {"level": "warn", "key": "log.run_stopped"}) in events
    assert events[-1][0] == "batch_done"
    assert events[-1][1]["succeeded"] == 0
