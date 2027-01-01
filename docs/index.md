---
hide:
  - navigation
  - toc
---

<div class="ez-hero" markdown>

![](assets/branding/logo.svg){ .ez-hero__logo }

# Flash-Excel

Clean and reshape your Excel and CSV files. Describe the transformation once, apply it to any number of files.
{ .ez-hero__tagline }

[Get started](get-started.md){ .md-button .md-button--primary }
[Build a preset file](reference/preset-file.md#build-a-preset-file){ .md-button }

<div class="ez-hero__flow" markdown>

1. [Load files](tasks/files/load-source-files.md)
2. [Create a preset](tasks/presets/create-a-preset.md)
3. [Run it](tasks/run/run-a-preset.md)
4. [Schedule it](tasks/automate/schedule-a-preset.md)

</div>

</div>

--8<-- "includes/app-demo.md"

**Flash-Excel** is a Windows desktop application that cleans and reshapes Excel and CSV files with reusable presets: you describe the transformation once, then apply it to any number of files, by hand or on a schedule.

[![CI](https://img.shields.io/github/actions/workflow/status/neuraaak/Flash-Excel/01-ci.yml?style=flat&label=ci&logo=githubactions&logoColor=white&cacheSeconds=900)](https://github.com/neuraaak/Flash-Excel/actions/workflows/01-ci.yml)
[![Docs](https://img.shields.io/badge/docs-GitHub%20Pages-blue?style=flat&logo=materialformkdocs&logoColor=white&cacheSeconds=900)](https://neuraaak.github.io/Flash-Excel/)
[![License](https://img.shields.io/badge/license-MIT-green?style=flat&logo=github&logoColor=white&cacheSeconds=900)](https://github.com/neuraaak/Flash-Excel/blob/main/LICENSE)
[![uv](https://img.shields.io/badge/package%20manager-uv-DE5FE9?style=flat&logo=uv&logoColor=white&cacheSeconds=900)](https://github.com/astral-sh/uv)
[![linter](https://img.shields.io/badge/linter-ruff-D7FF64?style=flat&logo=ruff&logoColor=white&cacheSeconds=900)](https://github.com/astral-sh/ruff)
[![type checker](https://img.shields.io/badge/type%20checker-ty-261230?style=flat&logo=astral&logoColor=white&cacheSeconds=900)](https://github.com/astral-sh/ty)
[![test runner](https://img.shields.io/badge/test%20runner-pytest-0A9EDC?style=flat&logo=pytest&logoColor=white&cacheSeconds=900)](https://pytest.org)

## 🚀 Quick start

New to Flash-Excel? [Get started](get-started.md) takes you from the installer to your first transformed file in a few minutes.

## 📚 Documentation

| Section                                 | What you find there                                                                 |
| :-------------------------------------- | :---------------------------------------------------------------------------------- |
| [Get started](get-started.md)           | Install Flash-Excel and transform a first file.                                     |
| [Guides](tasks/index.md)                | Step-by-step tasks: load files, build presets, run them, automate runs, settings.  |
| [Concepts](concepts/index.md)           | Presets, step order, error handling and automatic updates explained.                |
| [Reference](reference/index.md)         | Every step, computed-column function, setting, command-line option and file path.   |
| [Troubleshooting](troubleshooting.md)   | Error messages and problems, with their cause and fix.                              |
| [FAQ](faq.md)                           | Short answers to recurring questions.                                               |
| [Release notes](release-notes.md)       | What changed in each version.                                                       |

## ⭐ Popular tasks

- [Create a preset](tasks/presets/create-a-preset.md)
- [Add a computed column](tasks/presets/add-a-computed-column.md)
- [Run a preset](tasks/run/run-a-preset.md) on one file or a whole batch
- [Schedule a preset](tasks/automate/schedule-a-preset.md) to run every day

## 🆘 Where to get help

- Something fails? Look up the message in [Troubleshooting](troubleshooting.md).
- A quick question? Check the [FAQ](faq.md).
- Found a bug or need a feature? Open an issue on [GitHub](https://github.com/neuraaak/Flash-Excel/issues).

## ⚖️ License

Flash-Excel is released under the [MIT License](https://github.com/neuraaak/Flash-Excel/blob/main/LICENSE).
