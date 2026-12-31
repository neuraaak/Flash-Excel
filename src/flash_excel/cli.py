# ///////////////////////////////////////////////////////////////
# CLI - Headless pipeline runner
# Project: flash-excel
# ///////////////////////////////////////////////////////////////

"""Run a preset over one or more files without opening the window.

This is the entry point for anything that is not a person clicking: the
Windows Task Scheduler, a batch file, a CI step. Scheduling is deliberately
left to the scheduler — it survives a reboot, runs without a session, and
reports failures, none of which a desktop application does well.

Exit codes: ``0`` every file succeeded, ``1`` at least one failed, ``2``
the arguments were unusable.
"""

from __future__ import annotations

import logging
import sys

# ///////////////////////////////////////////////////////////////
# IMPORTS
# ///////////////////////////////////////////////////////////////
# Standard library imports
import webbrowser
from pathlib import Path
from typing import Annotated, Literal

# Third-party imports
import polars as pl
import typer

# Local imports
from flash_excel import __version__
from flash_excel.config import load_app_config, resolve_csv_output
from flash_excel.core.models import Preset
from flash_excel.core.pipeline import run_pipeline
from flash_excel.io.loader import detect_separator, read_csv, read_excel
from flash_excel.io.writer import (
    ensure_output_is_not_an_input,
    resolve_output_path,
    write_dataframe,
)
from flash_excel.logs import log, setup_logging
from flash_excel.paths import packaged_executable
from flash_excel.presets import load_preset

# ///////////////////////////////////////////////////////////////
# CONSTANTS
# ///////////////////////////////////////////////////////////////

DOCS_URL = f"https://neuraaak.github.io/Flash-Excel/{__version__}/"

app = typer.Typer(
    invoke_without_command=True,
    context_settings={"help_option_names": ["-h", "--help"]},
    add_completion=False,
    pretty_exceptions_enable=False,
)
_EXCEL_SUFFIXES = frozenset({".xlsx", ".xls", ".xlsm"})

# ///////////////////////////////////////////////////////////////
# FUNCTIONS
# ///////////////////////////////////////////////////////////////


def _attach_console() -> None:
    """Reuse the calling terminal's console, if there is one.

    The packaged application is built windowed (``console = false``), so a
    packaged run has no stdout and every print vanishes. Attaching to the
    parent console gives the output back when the executable is launched
    from a prompt, and is a no-op when there is no parent — a scheduled task,
    or a plain double-click.
    """
    if packaged_executable() is None or sys.platform != "win32":
        return
    import contextlib
    import ctypes

    ATTACH_PARENT_PROCESS = -1
    if not ctypes.windll.kernel32.AttachConsole(ATTACH_PARENT_PROCESS):
        return
    with contextlib.suppress(OSError):
        sys.stdout = open("CONOUT$", "w", encoding="utf-8", buffering=1)  # noqa: SIM115
        sys.stderr = sys.stdout


def _read_source(source: Path, preset: Preset) -> pl.DataFrame:
    """Load one source file with the input settings carried by the preset."""
    if source.suffix.lower() in _EXCEL_SUFFIXES:
        return read_excel(source)
    separator = preset.meta.csv_separator or detect_separator(source)
    return read_csv(
        source,
        separator,
        preset.meta.csv_encoding,
        preset.meta.csv_decimal_comma,
    )


def _version_callback(value: bool) -> None:
    if value:
        typer.echo(f"Flash-Excel {__version__}")
        raise typer.Exit()


@app.command("docs")
def docs_command() -> None:
    """Open the documentation of the installed version in the default browser."""
    try:
        opened = webbrowser.open(DOCS_URL, new=2)
    except (OSError, RuntimeError, webbrowser.Error) as exc:
        typer.echo(f"Error: {exc}", err=True)
        raise typer.Exit(1) from exc
    typer.echo(f"Opened documentation: {DOCS_URL}" if opened else DOCS_URL)


@app.command("update")
def update_command(
    debug: Annotated[
        bool, typer.Option(help="Show detailed updater diagnostics in the console.")
    ] = False,
) -> None:
    """Check for an update and install it through the native Rust window."""
    executable = packaged_executable()
    if executable is None:
        typer.echo("Error: updates require the installed application.", err=True)
        raise typer.Exit(1)

    setup_logging(debug=debug)
    problems: list[str] = []

    def record_problem(record: logging.LogRecord) -> bool:
        if record.levelno >= logging.WARNING:
            problems.append(record.getMessage())
        return True

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(logging.Formatter("%(levelname)s: %(message)s"))
    handler.addFilter(record_problem)
    loggers = [logging.getLogger(name) for name in ("eztuf", "tuf")]
    previous = [(logger.level, logger.propagate) for logger in loggers]
    for logger in loggers:
        logger.addHandler(handler)
        logger.setLevel(logging.DEBUG if debug else logging.INFO)
        logger.propagate = False

    try:
        import update  # ty: ignore[import-not-found]  # generated at build time
        from eztuf import get_updater_path

        if not update.UPDATER_GUI:
            raise RuntimeError("This build does not enable the native Rust updater.")
        binary = get_updater_path(gui=True)
        typer.echo(f"Current version: {update.VERSION}")
        typer.echo(f"Checking update repository: {update.UPDATE_URL}")
        typer.echo(f"Native updater: {binary.name}")
        # The build puts the icon next to the updater.
        icon = binary.with_name(Path(update.GUI_ICON).name) if update.GUI_ICON else None
        # Reuse the generated client with refresh_required=True. The public
        # check_and_apply wrapper does not expose progress or disable fallback.
        client = update._make_client()
        try:
            target = client.check_for_updates()
        except SystemExit as exc:
            raise RuntimeError("The update metadata check did not complete.") from exc
        if target is None:
            if problems:
                raise RuntimeError(
                    "Could not verify update metadata; see diagnostics above."
                )
            typer.echo("Flash-Excel is up to date.")
            return

        typer.echo(f"Update available: {target.version}")
        typer.echo(
            "Downloading and verifying the update before opening the Rust window..."
        )
        last_percent = -1

        def progress(*, bytes_downloaded: int, bytes_expected: int) -> None:
            nonlocal last_percent
            percent = bytes_downloaded * 100 // max(bytes_expected, 1)
            if percent != last_percent:
                typer.echo(
                    f"Download: {percent}% ({bytes_downloaded}/{bytes_expected} bytes)"
                )
                last_percent = percent

        try:
            # Do not replay the update subcommand when the installer restarts us.
            client.download_and_apply_update(
                skip_confirmation=True,
                progress_hook=progress,
                gui=True,
                gui_theme=update.GUI_THEME,
                gui_accent=update.GUI_ACCENT,
                gui_language=update.GUI_LANGUAGE,
                gui_layout=update.GUI_LAYOUT,
                gui_buttons=update.GUI_BUTTONS,
                gui_background=update.GUI_BACKGROUND,
                gui_icon=icon,
                gui_fallback=False,
                restart_command=[str(executable)],
            )
        except SystemExit as exc:
            if exc.code not in (None, 0):
                raise RuntimeError(
                    f"Native updater exited with code {exc.code}."
                ) from exc
            typer.echo(
                "Rust updater accepted the update. Flash-Excel is exiting for installation."
            )
            raise typer.Exit() from exc
        raise RuntimeError(
            "The update was not installed (cancelled or failed); see diagnostics above."
        )
    except typer.Exit:
        raise
    except Exception as exc:
        log("ERROR", f"Manual update failed: {exc}")
        typer.echo(f"Update failed: {exc}", err=True)
        raise typer.Exit(1) from exc
    finally:
        for logger, (level, propagate) in zip(loggers, previous, strict=True):
            logger.removeHandler(handler)
            logger.setLevel(level)
            logger.propagate = propagate
        handler.close()


@app.callback()
def _run(
    ctx: typer.Context,
    preset: Annotated[
        Path | None, typer.Option(help="Path to the .toml preset.")
    ] = None,
    inputs: Annotated[
        list[Path] | None,
        typer.Option("--input", help="Source files; repeat for each file."),
    ] = None,
    output: Annotated[Path | None, typer.Option(help="Destination folder.")] = None,
    format: Annotated[
        Literal["keep", "xlsx", "csv", "parquet"], typer.Option(help="Output format.")
    ] = "keep",
    pattern: Annotated[
        str, typer.Option(help="Output stem, where {name} is the source stem.")
    ] = "{name}_clean",
    debug: Annotated[bool, typer.Option(help="Verbose logging.")] = False,
    _version: Annotated[
        bool,
        typer.Option(
            "--version",
            "-v",
            callback=_version_callback,
            is_eager=True,
            help="Show the version and exit.",
        ),
    ] = False,
) -> None:
    """Apply a preset to one or more files, without the window."""
    if ctx.invoked_subcommand is not None:
        return
    if preset is None:
        raise typer.BadParameter("Missing option '--preset'.")
    if not inputs:
        raise typer.BadParameter("Missing option '--input'.")
    setup_logging(debug=debug)
    raise typer.Exit(_run_batch(preset, inputs, output, format, pattern))


def _run_batch(
    preset_path: Path,
    inputs: list[Path],
    output: Path | None,
    format: str,
    pattern: str,
) -> int:
    """Process each source independently, preserving the batch exit codes."""
    preset = load_preset(preset_path)
    app_config = load_app_config()
    separator, decimal_comma = resolve_csv_output(app_config.get("csv"))
    locale = app_config.get("locale", "en")

    failures = 0
    for source in inputs:
        # One bad file must not cancel the rest of the batch: a scheduled run
        # over a folder would otherwise stop at the first file still open in
        # Excel.
        try:
            df = run_pipeline(_read_source(source, preset), preset)
            out_path, fmt = resolve_output_path(source, format, output, pattern)
            ensure_output_is_not_an_input(out_path, inputs)
            write_dataframe(df, out_path, fmt, locale, separator, decimal_comma)
            message = f"{source.name} -> {out_path} ({len(df)} rows)"
            log("INFO", message)
            print(message)
        except Exception as exc:
            failures += 1
            message = f"{source.name} FAILED: {exc}"
            log("ERROR", message)
            print(message, file=sys.stderr)

    return 1 if failures else 0


def _normalize_inputs(argv: list[str]) -> list[str]:
    """Keep the existing variadic --input syntax for scheduled commands."""
    normalized: list[str] = []
    in_inputs = False
    for arg in argv:
        if arg.startswith("-"):
            in_inputs = arg == "--input" or arg.startswith("--input=")
            normalized.append(arg)
        elif in_inputs:
            if normalized[-1] != "--input":
                normalized.append("--input")
            normalized.append(arg)
        else:
            normalized.append(arg)
    return normalized


def main(argv: list[str] | None = None) -> int:
    """Invoke the CLI while returning batch exit codes to the entry point."""
    _attach_console()
    try:
        app(
            args=_normalize_inputs(sys.argv[1:] if argv is None else argv),
            prog_name="flash-excel",
        )
    except SystemExit as exc:
        if exc.code in (0, 1):
            return int(exc.code)
        raise
    return 0


# ///////////////////////////////////////////////////////////////
# PUBLIC API
# ///////////////////////////////////////////////////////////////

__all__ = ["app", "main"]
