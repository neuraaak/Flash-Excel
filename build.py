# ///////////////////////////////////////////////////////////////
# BUILD - Compile flash-excel via ezcompiler (>= 5.5.0)
# ///////////////////////////////////////////////////////////////

r"""Build script for flash-excel.

Reads the configuration from [tool.ezcompiler] in pyproject.toml and runs the
whole pipeline: version -> compile -> zip -> installer -> signed TUF release.
Everything stays local.

This script never publishes. Pushing the signed TUF tree to the update
backend is a separate, explicit step, run once the build has been checked:

    .scripts\build\publish-update.cmd     (or: ezcompiler publish update)
    .scripts\build\publish-release.cmd    (or: ezcompiler publish release)

Prerequisites:
    - the existing TUF signing keys must be converted to .tufup/keys-v5
      (`ezcompiler tuf migrate-keys .tufup/keys .tufup/keys-v5`)
    - for a new update channel only, initialise keys with `ezcompiler tuf init`
    - the Visual Studio C++ build tools, for Nuitka
    - Inno Setup (ISCC.exe) for the installer stage

Usage:
    uv run build.py                  # full pipeline
    uv run build.py --skip-build     # reuse dist/ as-is (installer iteration)
    uv run build.py --skip-release   # no TUF release (rebuild a version)

    # Faster trial build with another compiler (the release uses Nuitka)
    uv run build.py --compiler PyInstaller --skip-installer --skip-release
"""

from __future__ import annotations

# ///////////////////////////////////////////////////////////////
# IMPORTS
# ///////////////////////////////////////////////////////////////
# Standard library imports
import sys
from pathlib import Path
from typing import Annotated, Literal

# Third-party imports
import typer
from ezcompiler import EzCompiler
from ezcompiler.services import ConfigService, UpdaterService
from ezplog import Ezpl

# ///////////////////////////////////////////////////////////////
# CONSTANTS
# ///////////////////////////////////////////////////////////////

PROJECT_ROOT = Path(__file__).resolve().parent

# ///////////////////////////////////////////////////////////////
# HELPERS
# ///////////////////////////////////////////////////////////////


def _force_utf8_stdout() -> None:
    """Avoid UnicodeEncodeError from the ezplog output on a cp1252 console."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure is not None:
            reconfigure(encoding="utf-8", errors="replace")


# ///////////////////////////////////////////////////////////////
# MAIN
# ///////////////////////////////////////////////////////////////


app = typer.Typer(
    context_settings={"help_option_names": ["-h", "--help"]},
    add_completion=False,
    pretty_exceptions_enable=False,
)


@app.command()
def main(
    skip_release: Annotated[
        bool,
        typer.Option(
            help="Skip the TUF release stage when rebuilding a published version."
        ),
    ] = False,
    skip_installer: Annotated[
        bool, typer.Option(help="Skip the Inno Setup installer stage.")
    ] = False,
    skip_build: Annotated[
        bool,
        typer.Option(
            help="Reuse the existing build, skipping version generation and compilation."
        ),
    ] = False,
    compiler: Annotated[
        Literal["PyInstaller", "Nuitka"] | None,
        typer.Option(help="Compiler to use instead of the configured one."),
    ] = None,
) -> int:
    """Build flash-excel locally, without publishing."""
    _force_utf8_stdout()
    Ezpl()  # enables the ezplog output (printer/logger stay silent otherwise)

    # Single config from pyproject.toml (+ ezcompiler.yaml when present).
    config = ConfigService.build_compiler_config(
        pyproject_path=PROJECT_ROOT / "pyproject.toml",
        search_dir=PROJECT_ROOT,
        cli_overrides={"compilation": {"compiler": compiler}} if compiler else None,
    )

    # Generates the auto-update client files (settings.py/update.py/root.json)
    # next to main.py and bundles them. settings.py pins the current VERSION,
    # hence the regeneration on every build. root.json is copied from
    # .tufup/repo/metadata/ (the bundle's TUF trust anchor).
    updater_files = UpdaterService.generate(config, PROJECT_ROOT)
    config.include_files["files"].extend(str(f) for f in updater_files)

    ez = EzCompiler(config)

    # version -> compile -> zip -> installer -> signed TUF release
    ez.run_pipeline(
        console=config.console,
        skip_installer=skip_installer,
        skip_release=skip_release,
        skip_build=skip_build,
    )

    return 0


if __name__ == "__main__":
    app()
