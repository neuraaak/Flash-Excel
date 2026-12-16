import pytest

pytestmark = pytest.mark.smoke


def test_main_module_imports_without_error():
    import main

    assert hasattr(main, "dispatch")


def test_dispatch_routes_a_preset_argument_to_the_headless_runner(monkeypatch):
    """The window must not open — and webview must not load — for a batch run."""
    import main

    seen: list[list[str]] = []
    monkeypatch.setattr(
        "flash_excel.cli.main", lambda argv: seen.append(argv) or 0, raising=True
    )

    assert main.dispatch(["--preset", "x.toml", "--input", "a.csv"]) == 0
    assert seen == [["--preset", "x.toml", "--input", "a.csv"]]


@pytest.mark.parametrize(
    "argv",
    [
        ["--help"],
        ["-h"],
        ["--version"],
        ["-v"],
        ["docs"],
        ["update"],
        ["update", "--help"],
        ["--preset=x.toml", "--input=a.csv"],
        ["--unknown"],
    ],
)
def test_dispatch_routes_commands_and_options_to_cli(argv, monkeypatch):
    import main

    seen = []
    monkeypatch.setattr("flash_excel.cli.main", lambda args: seen.append(args) or 0)
    assert main.dispatch(argv) == 0
    assert seen == [argv]


@pytest.mark.parametrize("argv", [[], ["--debug"]])
def test_dispatch_opens_window_without_commands(argv, monkeypatch):
    import sys
    import types

    import main

    seen = []
    monkeypatch.setitem(
        sys.modules,
        "flash_excel.ui.app",
        types.SimpleNamespace(run=lambda: seen.append(True)),
    )
    assert main.dispatch(argv) == 0
    assert seen == [True]
