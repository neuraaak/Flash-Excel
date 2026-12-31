# AGENTS.md — flash-excel

Context file for AI agents. Read this before any code task.

---

## What this project is

**flash-excel** is a Windows desktop application that applies transformation pipelines
to Excel and CSV files using TOML-based configuration presets. The user loads a source
file, selects or creates a preset, and executes a sequence of typed steps
(rename, select, cast types, filter rows, clean text, deduplicate, sort…).

---

## Tech stack

| Layer       | Technology                                          |
| ----------- | --------------------------------------------------- |
| UI shell    | pywebview (native window hosting a local web page)  |
| Front-end   | Vue 3 (ESM browser build), vue-i18n and Tailwind, all vendored |
| Data engine | Polars + fastexcel (read) / xlsxwriter (write)      |
| Validation  | Pydantic v2 (discriminated unions)                  |
| Presets     | TOML (`tomllib` read / `tomli-w` write)             |
| Config      | YAML (`app.config.yaml`, `theme.config.yaml`)       |
| Logging     | ezplog                                              |
| Build       | ezcompiler (Nuitka + Inno Setup + tufup/TUF)        |
| Toolchain   | uv, ruff, ty (pyright), pytest, import-linter; pnpm, ESLint, Prettier, TypeScript (check only) |

Python 3.14 · Windows-first · src layout (`src/flash_excel/`)

### Python version

`.python-version` is the reference interpreter for development, CI and release
validation; it pins the exact CPython patch. Python **3.14** is the only
supported application line today: the shipped installer bundles that
interpreter, and every tool targets it (`requires-python = ">=3.14"`, Ruff
`py314`, ty and Pyright `3.14`, the CI matrix). Moving to a new line means
updating all of them together.

`requires-python` has no upper bound on purpose: Flash-Excel ships as an
installer, not through pip, and a cap there only makes resolvers fail instead
of protecting anyone.

3.14 evaluates annotations lazily (PEP 649/749), so new modules do not need
`from __future__ import annotations`. Do not strip it from existing modules
in passing: Pydantic models and Typer commands read annotations at runtime, so
check those consumers before changing how a module's annotations are written.

The UI is HTML/CSS/JS in a native window — **not** a native-widget GUI toolkit.
The table above is the whole stack: anything outside it is not a dependency of
this project, whatever an older note or a stale cache may suggest.

### Language conventions

This is a public repository: **write all new content in English** — commit
messages, docstrings, comments, documentation, and the source UI strings in
`i18n/locales/en.json` (`fr.json` beside it holds the French translations).

English is the convention everywhere, with no exception left over: comments,
docstrings, config comments, build scripts, CLI output and log messages.

Three things are deliberately **not** English and must stay as they are:

- the computed-column function names (`CONCATENER`, `MAJUSCULE`, `SI`…), which
  are the preset expression DSL, modelled on French Excel. Renaming one would
  break every preset already written;
- `i18n/locales/fr.json`, which is the French translation itself;
- the `docs/**/*.fr.md` pages, which are the French translation of the
  user documentation.

Commits follow Conventional Commits (`type(scope): imperative description`),
with a body explaining the *why* — see `git log` for the established tone.

---

## Module structure

```text
src/flash_excel/
├── core/
│   ├── models.py        # Pydantic discriminated-union models (Preset, steps)
│   ├── registry.py      # @action("name") decorator → REGISTRY dict
│   ├── pipeline.py      # run_pipeline()
│   └── steps/           # One file per step: rename, select, drop, cast,
│                        #   replace, clean, fill, computed, filter,
│                        #   deduplicate, sort, reorder
├── io/
│   ├── loader.py        # File → Polars DataFrame (+ read_schema,
│   │                    #   detect_separator)
│   ├── writer.py        # DataFrame → output file
│   └── models.py        # I/O config models
├── presets/
│   ├── parser.py        # TOML → validated Preset
│   └── store.py         # Preset file storage / retrieval
├── ui/
│   ├── app.py           # pywebview bootstrap: create_window(js_api=…) + start()
│   ├── api.py           # FlashExcelAPI — the only Python↔JS bridge
│   ├── scheduling.py    # Task Scheduler XML + .cmd launcher from run settings
│   └── web/             # Front-end served from disk via file:// URI
│       ├── index.html
│       ├── css/         # tokens.css (design tokens) + per-page sheets
│       └── js/
│           ├── api.js             # Thin wrapper over window.pywebview.api
│           ├── i18n/              # vue-i18n instance, languages.js, locales/<code>.json
│           ├── steps-registry.js  # Canonical step order + i18n keys
│           ├── components/        # AppShell, FileLoader, ActionSteps, tables/
│           ├── pages/             # Processing.js, Presets.js
│           └── vendor/            # Vue, vue-i18n, tailwind.js, icons.js
├── assets/config/       # Packaged config templates (app + theme)
├── cli.py               # Headless runner: --preset/--input, no window (see below)
├── config.py            # Load/save user config, theme resolution, installer locale
├── logs.py              # setup_logging() / log() — ezplog, rotating file
├── migration.py         # Moves legacy bin/ data to the user-data locations
└── paths.py             # Centralized path resolution (see "Where data lives")
```

---

## Core architecture pattern

### Registry + Discriminated Unions + Pipeline

Steps are defined as a **Pydantic discriminated union** on the `action` field.
Action names are **verb_noun and explicit** — never the short form:

```python
# core/models.py
class DropColumnsStep(BaseModel):
    action: Literal["drop_columns"]
    columns: list[str]


Step = Annotated[DropColumnsStep | FilterRowsStep | ..., Field(discriminator="action")]
```

Step implementations register themselves via decorator:

```python
# core/steps/drop.py
from flash_excel.core.registry import action


@action("drop_columns")
def drop_columns(df: pl.DataFrame, columns: list[str]) -> pl.DataFrame:
    return df.drop(columns)
```

The pipeline dispatches at runtime, raising `KeyError` on an unregistered action:

```python
# core/pipeline.py
for step in preset.steps:
    handler = REGISTRY.get(step.action)
    df = handler(df, **step.model_dump(exclude={"action"}))
```

**Registered actions** (12, all of them editable in the UI and covered by
`RECOMMENDED_ACTION_ORDER`): `rename_columns`, `select_columns`, `drop_columns`,
`cast_types`, `replace_values`, `clean_text`, `fill_nulls`,
`add_computed_column`, `filter_rows`, `deduplicate_rows`, `sort_rows`,
`reorder_columns`.

A step is only registered if `core/steps/__init__.py` imports its module, so a
new file must be added there too — `tests/unit/ui/test_steps_registry_parity.py`
enforces the whole chain (model, handler, editor, i18n keys in both locales).

`core/models.py` also exposes `RECOMMENDED_ACTION_ORDER` — a logical ordering used
for UI guidance only. The pipeline always executes steps in preset order.

**Extending the pipeline = 1 new model (added to the `Step` union) + 1 `@action`
function + 1 entry in `web/js/steps-registry.js` + a table component if it needs
an editor + the i18n keys in both locale files.**

### Schema tracking without data loading

Column availability per step is simulated **client-side**, in
`web/js/components/ActionSteps.js` (`applyStepToColumns` / `applyStepToSchema`,
chained through `columnsByStep` / `schemaByStep`): it tracks names *and* types,
and recomputes on every keystroke without a bridge round-trip. There is
deliberately no Python equivalent — one existed, was never called, and was
deleted.

---

## pywebview + Vue workflow

### Startup sequence

```text
setup_logging(debug)       # ezplog → %LOCALAPPDATA%\flash-excel\logs\
migrate_legacy_presets()   # Moves what is left of the pre-1.3.0 bin/ presets
consume_installer_locale() # Reads installer.ini once, then deletes the marker
FlashExcelAPI()            # Stateful bridge instance, one per app lifetime
webview.create_window(url=index.html.as_uri(), js_api=api, …)
webview.start(debug=…, icon=…)
```

Run with `--debug` to enable the pywebview devtools and verbose logging.

### Headless mode

`main.py` dispatches on the command line: with `--preset`, it calls
`flash_excel.cli.main` instead of opening the window, and `webview` is never
imported. One executable serves both modes — the installer ships a single
`.exe` and a scheduled task calls it directly.

```bash
python main.py --preset clean.toml --input a.xlsx b.xlsx --output out/
```

`--input` takes several files: each is processed independently, and one
failure does not cancel the rest of the batch. Exit code `0` when every file
succeeded, `1` when at least one failed, `2` on bad arguments.

**Scheduling is delegated to Windows, never run by the app.** The Windows Task
Scheduler survives a reboot and reports failures; a desktop application does
none of that well. So the app holds no timer: `ui/scheduling.py` turns the
current run settings (preset, inputs, output folder, format, pattern) into a
headless command line, and the UI offers two ways to use it:

- `create_scheduled_task` registers a **daily** task under `\Flash-Excel\`
  through `schtasks /create /xml` (the XML form avoids `/tr`'s 261-character
  limit). It requires an explicit `confirmed=True` from the UI, runs as the
  current user with least privilege, and works on Windows only;
- `create_execution_launcher` saves the same command as a `.cmd` file the user
  double-clicks, which pauses so the console output stays readable.

`get_schedule_command` returns the equivalent `schtasks` command for display.
Arguments containing `%`, `!`, quotes or newlines are refused, since `cmd.exe`
would expand them even inside quotes.

The packaged build is windowed (`console = false`), so `cli.py` attaches to
the parent console when there is one. Output is therefore visible from a
prompt and absent on a double-click, while the exit code and the log file
work in both cases.

### The Python↔JS bridge

`ui/api.py` is the **entire** surface between the two worlds. Every public method
of `FlashExcelAPI` becomes `await window.pywebview.api.<method>()` in JS.

- Methods must be **synchronous** from Python's perspective — pywebview wraps them
  in promises on the JS side. Long work (running a pipeline) goes on a thread with
  a `threading.Event` for cancellation, as `_run_thread` / `_stop_event` do.
- **Return convention, always a dict:** `{"ok": True, "data": …}` on success,
  `{"ok": False, "error": "<message>"}` on failure. Never raise across the bridge.
- The local web page is loaded through `Path.as_uri()` — never a hand-built
  `file://` string, which breaks on Windows drive letters.

**Run events.** `run_preset` takes a *list* of files and processes them in
order on one thread. Every event pushed to `window.flashEvent` is stamped by
`_push` with the `file_index` it belongs to, so the front-end routes it to its
queue row; a final `batch_done` carries `succeeded`/`total`. Error mode
`stop` ends the whole batch, not just the current file.

### Styling — design tokens, no hardcoded colors

Colors live as CSS custom properties in `web/css/tokens.css`
(`--surface_base`, `--surface_raised`, `--border_subtle`, `--accent_brand`,
`--text_primary`, `--semantic_error`…). Use `var(--token)`; never inline a hex or
`rgb()` value in a component or page sheet.

The same palette names are declared per theme in `assets/config/theme.config.yaml`
(one block per palette, `dark` and `light` variants) and resolved by `config.py`.
A new color means a new token in both places, not a literal at the call site.

### Translation system

All visible text goes through [vue-i18n](https://vue-i18n.intlify.dev) — no
literal strings in templates. It installs `$t` on every component, with nothing
to import or inject:

```js
// in a template:  {{ $t('nav.processing') }}
// in a method:    this.$t('proc.n_files', { count: files.length })
```

- Messages are nested JSON, one file per language, named after its BCP 47 tag:
  `web/js/i18n/locales/en.json` and `fr.json`. Add a key to **both**.
- Use a plural (`"{count} file | {count} files"`) rather than `file(s)`: the
  `count` or `n` parameter picks the form, by the rules of the language.
- English is the source language; a missing key falls back to English, then to
  the key itself. `tests/unit/ui/test_locales.py` checks that the files match
  and that every key used by the code exists.
- To add a language: its JSON file and one line in `i18n/languages.js`. The
  installer's languages are mapped separately, in `config.py`.

---

## Where data lives

Nothing is written inside the installation folder — an auto-update replaces it.
All paths come from `paths.py`; never rebuild them by hand.

| What                | Constant               | Location                           |
| ------------------- | ---------------------- | ---------------------------------- |
| Config templates    | `CONFIG_TEMPLATES_DIR` | Packaged in `assets/config/`       |
| User config + theme | `USER_CONFIG_DIR`      | `%APPDATA%\flash-excel\`           |
| Logs                | `LOG_DIR`              | `%LOCALAPPDATA%\flash-excel\logs\` |
| Presets             | `PRESETS_DIR`          | `Documents\flash-excel\presets\`   |
| Install folder (RO) | `BIN_DIR`              | Alongside the executable           |

`LEGACY_APP_CONFIG` / `LEGACY_PRESETS_DIR` point at the pre-1.3.0 `bin/` locations
and exist only for `migration.py`.

---

## Development workflow

Every development command is a [Poe the Poet](https://poethepoet.natn.io/) task
defined in `pyproject.toml` (`[tool.poe.tasks]`) — the single definition the CI
workflow also calls, so local and CI cannot drift apart. `uv run poe` lists
them all. Tasks run through uv's executor with `no-sync`: run `uv sync` first,
a task never re-syncs the venv itself.

```bash
uv sync                    # Install everything (dev group: includes test + docs)
uv run poe run             # Run the app  (poe run-debug for devtools + verbose logs)
uv run poe check           # Full local gate — what CI runs
uv run poe test            # Run tests (no coverage floor: partial runs stay usable)
uv run poe test-ci         # Tests + the 70% coverage gate
uv run poe lint            # Lint        (poe lint-fix to auto-fix)
uv run poe format          # Format      (poe format-check to verify only)
uv run poe fix             # lint-fix, then format
uv run poe typecheck       # Type check (ty — the single gate; pyright is IDE-only)
uv run poe imports         # Layer dependency contracts
uv run poe security        # Bandit on the code, then pip-audit on the locked deps
uv run poe pre-commit      # Every pre-commit hook on the whole tree
uv run poe check-js        # Full local gate of the JavaScript — what CI runs
uv run poe lint-js         # ESLint      (poe lint-js-fix to auto-fix)
uv run poe format-js       # Prettier    (poe format-js-check to verify only)
uv run poe typecheck-js    # Type check  (tsc: the files stay plain JavaScript)
uv run poe security-js     # ESLint security rules, then pnpm audit
uv run poe test-js         # Node tests of the web UI JS (tests/**/*.test.mjs)
uv run poe docs            # Serve the user docs locally (Zensical; --lang fr for French)
uv run poe docs-build      # Strict docs build — what the 04-docs workflow runs on PRs
uv run poe docs-widgets    # Regenerate the interactive docs widgets (needs Node)
uv run poe docs-demo       # Record the docs walkthrough again (needs Chromium)
```

The user documentation lives in `docs/` (Zensical, configured by
`mkdocs.yml`, product-style pages for end users — no API or architecture pages)
and is deployed to GitHub Pages by `.github/workflows/04-docs.yml`, called from
`02-tag-sync`. A behaviour change visible to users updates the matching page
**in both languages**: each `x.md` (English, the source) has a French `x.fr.md`
beside it, built under `/fr/` by `zensical-i18n`. The French pages quote
the UI labels of `fr.json` exactly, and keep the English heading anchors
(`{#anchor}`) so cross-page links resolve in both languages. A missing
translation falls back to English silently, so the build does not catch a
stale one.

Two pages carry an interactive widget, each complete without JavaScript:

- the walkthrough (home page, Get started) replays the screens `docs-demo`
  records from the real UI;
- the preset builder (Preset file reference) is generated by `docs-widgets`
  from the Pydantic step models and the UI's locale files.

`docs-widgets` writes the fragments in `includes/`, which are committed: run it
after changing a step model, a step label or the recording.
`tests/unit/test_docs_widgets.py` fails when they are stale.
`docs/stylesheets/ez-base.css`, `docs/javascripts/tablesort.js` and
`docs/javascripts/vendor/` are shared as is by the ez* documentation sites; what
belongs to Flash-Excel is in `theme.css`.

The JavaScript checks need `pnpm install` once per clone. They cover the web UI,
`docs/javascripts/` and the `.mjs` tests (the type check and the security rules
leave the tests out, as for Python). `poe test-js` runs the UI tests with Node's
built-in runner; `tests/unit/ui/memory-storage.mjs` gives each test its own
in-memory `localStorage`. They are deliberately **not** part of `poe check`: a
clone without Node still passes the Python gate.

- Prettier does not touch the Vue templates, which are plain strings.
- Wrap a component in `defineComponent()`: that is what types its `this`. What
  the root component provides is declared in `types/globals.d.ts`.
- `v-html` is refused by `security-js`: names come from the user's files.
- `package.json` declares the vendored Vue and vue-i18n, so that `pnpm audit`
  and Dependabot see them. To upgrade one, change its version there, then copy
  the file to `js/vendor/`; `tests/unit/ui/vendor.test.mjs` compares the two.
  Tailwind and the icons are not covered.

`poe check` chains `format-check → lint → typecheck → security → imports →
test-ci`, in that order. The coverage floor is carried by `test-ci` and not by
`[tool.pytest.ini_options].addopts`, so a narrowed run (`-k`, a marker, a single
file) does not fail on coverage.

Pre-commit hooks run ruff, ty, import-linter and a `_version.py` sync on every
commit (`uv run pre-commit install` once, after cloning). They stay file-scoped
on staged files and deliberately do not call the poe tasks, which run on the
whole tree.

A plain clone runs and tests fine. Only the auto-update path is inert: it is
guarded by `paths.packaged_executable()`, because the tufup client module is generated at build
time and bundled, so `check_update` / `apply_update` are no-ops outside the
packaged app.

Build and release are **maintainer-only and local, not CI**: `build.py` runs the
whole build (version → compile → zip → installer → signed TUF release) and never
publishes; publishing is a separate step (see CONTRIBUTING.md). Releases are
compiled with Nuitka; `build.py --compiler PyInstaller` makes a faster trial. Nuitka does
not set `sys.frozen`: use `paths.packaged_executable()` instead. The signing keys
and upload credentials are deliberately **not** in the repository, so a fresh
clone can build and test the app but cannot publish a release.

If you do hold the signing keys: never regenerate them. New keys invalidate the
trust anchor shipped with every installed client and break their auto-update
permanently.

---

## Key constraints

- **Windows-only** target (registry lookups for Documents, `%APPDATA%` paths,
  Inno Setup per-user install).
- **No hardcoded colors** anywhere — always `var(--token)` from `tokens.css`.
- **No literal UI strings** — every visible string is an i18n key in `en.json` + `fr.json`.
- **Nothing written to the install folder** — use the `paths.py` constants.
- **Bridge methods return `{ok, data|error}`** and never raise across the boundary.
- **Schema-aware UI**: when building step editors, populate column dropdowns
  from `ActionSteps.js`'s per-step schema chain, not the raw source file schema.
- **Presets are serialized by `tomli_w`**, never by hand: the writer dumps
  `model_dump(exclude_none=True)`, so every model field round-trips and a value
  TOML cannot express fails loudly instead of producing an unreadable file.
- **Layer contracts** (enforced by import-linter, see `pyproject.toml`):
  `ui`/`cli` → `presets`/`io` → `core` → `migration` → `config` → `logs` → `paths`.
  `presets` and `io` are independent siblings; `core` must never import `ui`.
