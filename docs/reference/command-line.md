# Command line

Flash-Excel can apply a preset without opening its window. This is what launchers and scheduled tasks use, and you can call it yourself from a Command Prompt, a batch file or another tool. For a step-by-step guide, see [Run from the command line](../tasks/automate/run-from-the-command-line.md).

## Syntax

```bat
Flash-Excel.exe --preset <preset.toml> --input <file> [<file> …] [--output <folder>] [--format keep|xlsx|csv|parquet] [--pattern <pattern>] [--debug]
```

`Flash-Excel.exe` is the program in the Flash-Excel installation folder. The exact path on your PC is shown in the **Schedule or create a launcher** window, after *Uses the installed application:*. Use the full path, in quotes, when you call it from another folder.

There is only one program: with no arguments (or only `--debug`), it opens the window. With `--preset`, it processes files without a window. `--help`, `--version`, `docs` and `update` also run without the main window.

## Options

| Option              | Required | Default                          | Description                                                                                                                         |
| :------------------ | :------: | :------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `--preset <path>`   | Yes      | —                                | The `.toml` preset file to apply. Any preset file works: local, shared or elsewhere.                                                |
| `--input <path> …`  | Yes      | —                                | One or more source files, separated by spaces. Each file is processed on its own.                                                   |
| `--output <folder>` | No       | `Documents\flash-excel\output`   | Destination folder, created if needed. A relative folder is placed inside `Documents\flash-excel\output`.                            |
| `--format <format>` | No       | `keep`                           | Output format: `keep` (same as the source file), `xlsx`, `csv` or `parquet`.                                                         |
| `--pattern <text>`  | No       | `{name}_clean`                   | Name of each output file, without extension. `{name}` is replaced by the source file name without its extension.                    |
| `--debug`           | No       | off                              | Writes detailed messages to the log file.                                                                                           |
| `-h`, `--help` | No | — | Shows the options and commands without opening the window. |
| `-v`, `--version` | No | — | Shows the application version and exits. |

Paths containing spaces must be in double quotes. You can also repeat `--input` for each source file.

### Documentation

Run `Flash-Excel.exe docs` to open the online user documentation for the version you have installed, in your default browser. For example, Flash-Excel 1.7.0 opens `https://neuraaak.github.io/Flash-Excel/1.7.0/`. If no browser can be opened, the documentation URL is printed instead.

### Manual update

Run the installed application from a terminal:

```bat
Flash-Excel.exe update
Flash-Excel.exe update --debug
```

The command shows the current version, update repository, download progress and errors. If an update is available, it verifies the downloaded files and opens the native update window with the system theme and Flash-Excel's green accent. The application exits once that window accepts installation; use the update window to restart it afterwards. Close other running Flash-Excel windows first.

`--debug` adds detailed updater diagnostics to the console. A missing footer link can mean the check failed: proxy, certificate, network and signature errors are shown here rather than reported as "up to date". This command uses the same update repository and signature verification as the interface; it does not bypass proxy or certificate requirements.

Updates require an installed build. Exit code `0` means no newer version was found or the native installer accepted the update. Exit code `1` means the check, download or installer failed, or installation was cancelled. A missing Rust installer is an error; this command does not fall back to a console installer.

### Output file names

With the defaults, `C:\Data\sales.xlsx` gives `Documents\flash-excel\output\sales_clean.xlsx`. An existing file with the same name is replaced.

`keep` reuses the source file's extension. It works for `.xlsx` and `.csv` sources. For `.xls` and `.xlsm` sources, Flash-Excel cannot write that format and the file fails with *Unsupported format: 'xls'*: pass `--format xlsx`. See [File formats](file-formats.md).

### Settings used from the app

A command-line run uses the settings saved in the app:

- the **CSV output** settings (**Column separator** and **Decimal mark**) for CSV output files;
- the **Language**, for the true/false labels in Excel output files (`True`/`False` in English, `VRAI`/`FAUX` in French).

The preset's own `[meta]` options decide how CSV source files are read. See [Settings](settings.md) and [Preset file format](preset-file.md).

## Behaviour

- Files are processed one after the other, in the order given.
- A file that fails — unreadable, locked by Excel, a step error, an output that cannot be written — gets no output file. **The next files are still processed.** There is no equivalent of the window's **On error** choice.
- If the preset itself cannot be loaded, nothing is processed.

### Messages

For each file, one line is printed and written to the [log file](data-locations.md#logs):

```text
sales.xlsx -> C:\Users\me\Documents\flash-excel\output\sales_clean.xlsx (1250 rows)
march.csv FAILED: No such file or directory (os error 2): ...
```

Successful files are reported on the standard output, failed ones on the standard error.

### Console

Flash-Excel is a windowed program. When you start it from a Command Prompt or PowerShell, it writes its messages into that console. When nothing started it from a console — a scheduled task, a double-click — there is no console and the messages go only to the log file. The exit code is set in every case.

!!! tip "Waiting for the end of the run"
    A batch file (`.cmd` or `.bat`) waits for each program it starts, so it can read the exit code in `%ERRORLEVEL%`. This is how the launchers created by Flash-Excel work. In an interactive prompt, Windows may give the prompt back before a windowed program ends: run the command from a batch file when you need the exit code.

## Exit codes

| Code | Meaning                                                                                                      |
| :--: | :----------------------------------------------------------------------------------------------------------- |
| `0`  | Every input file was processed and written; for `update`, no newer version was found or the native installer accepted installation. |
| `1`  | At least one input file failed, the preset could not be loaded, or the manual update failed or was cancelled. |
| `2`  | Invalid command line: a required option is missing, an option is unknown, or `--format` has another value.    |

## Examples

Apply a preset to one file, with the default output folder and format:

```bat
Flash-Excel.exe --preset "%USERPROFILE%\Documents\flash-excel\presets\monthly_hr_report.toml" --input "C:\Exports\hr.xlsx"
```

Process three files into a CSV in a chosen folder:

```bat
Flash-Excel.exe --preset clean.toml --input jan.xlsx feb.xlsx mar.xlsx --output "D:\Reports\Q1" --format csv
```

Name the outputs after the month and convert `.xls` sources to `.xlsx`:

```bat
Flash-Excel.exe --preset clean.toml --input "C:\Exports\report.xls" --format xlsx --pattern "{name}_2026-10"
```

Use the exit code in a batch file:

```bat
@echo off
"C:\path\to\Flash-Excel.exe" --preset clean.toml --input a.xlsx b.xlsx
if errorlevel 1 echo At least one file failed. See the log file.
```

## Related

- [Run from the command line](../tasks/automate/run-from-the-command-line.md)
- [Schedule a preset](../tasks/automate/schedule-a-preset.md) and [Create a launcher](../tasks/automate/create-a-launcher.md) — both call this command line for you.
