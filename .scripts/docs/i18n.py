"""Run zensical-i18n with portable paths in each language subprocess."""

import sys
from pathlib import Path
from unittest.mock import patch

from zensical_i18n import builder
from zensical_i18n.main import cli


def _command(*args, **kwargs):
    command = _original_command(*args, **kwargs)
    # Keep the interpreter, safe-path flag and serialized runner arguments.
    index = command.index("-m")
    command[index : index + 2] = [str(Path(__file__).resolve()), "--runner"]
    return command


def _overrides(settings, language):
    # zensical-i18n 0.3.0 uses str(Path) on Windows. Zensical treats these
    # relative paths as resource IDs and rejects backslashes.
    config = builder.overrides(settings, language)
    for key in ("docs_dir", "site_dir"):
        config[key] = config[key].replace("\\", "/")
    return config


if __name__ == "__main__":
    if sys.argv[1:2] == ["--runner"]:
        from zensical_i18n import runner

        del sys.argv[1]
        with patch.object(runner, "overrides", _overrides):
            runner.main()
    else:
        _original_command = builder._command
        with patch.object(builder, "_command", _command):
            cli()
