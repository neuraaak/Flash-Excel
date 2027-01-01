# Release notes

What changed for you in each version of Flash-Excel, newest first. Installers for every version are on the [GitHub releases page](https://github.com/neuraaak/Flash-Excel/releases). To install the latest one, see [Update Flash-Excel](tasks/update/update-flash-excel.md).

## 1.8.1 — 2027-01-01

### Improved

- Flash-Excel has a new logo: the same bolt, redrawn in 3D. The icon stays sharp at every size in Windows.

## 1.8.0 — 2026-12-31

### New

- The documentation has an animated tour of the application, a [form that writes a preset file](reference/preset-file.md#build-a-preset-file) for you, and reference tables you can sort.

### Improved

- The update window has a new compact design with the Flash-Excel icon and colours. It follows the language and the light or dark theme of Windows.
- The interface writes real singulars and plurals (`1 file`, `2 files`), and **Settings** shows each language in its own name.
- Flash-Excel is now compiled to native code.

### Fixed

- Presets from versions before 1.3.0 are now moved out of the installation folder, so a preset you delete no longer comes back at the next start. See [Data locations](reference/data-locations.md#presets-from-versions-before-130).
- **Type casting** converts text to **Date** and **Date & time** again.
- When the update server cannot be reached, the footer always says so, within 20 seconds, and links to the new installer next to **Repository** when GitHub has a newer version. An update that fails is reported the same way. See [Automatic updates](concepts/automatic-updates.md).

## 1.7.0 — 2026-12-17

### New

- On the **Processing** page, each file of the list has a button to remove it without clearing the others.
- The **Console** colours messages by level, highlights output paths and names, and has a **Copy log** button.
- On the right of the footer, an icon and a label show the run status: **Idle**, **Processing…** with the time elapsed, **Done**, **Finished with errors** or **Stopped**.
- **Add files** and drops now add to the list instead of replacing it, so you can gather files from several folders. A file already in the list is not added twice.
- The run panel is laid out in three numbered cards (preset, output, on error). The output card previews the name of the first output file, the error choice explains its effect, and the footer of the panel shows the files done with compact counters.
- Computed column functions have English names too (`IF`, `CONCAT`, `LEFT`…). The editor shows them in the interface language, and presets keep working in both. See [Computed column functions](reference/computed-functions.md).
- When the update server can't be reached, Flash-Excel checks the latest release on GitHub and, when it is newer, links to its page.
- Dragging files over the window shows where to drop them, and the list fills in at once.
- After an update installs, Flash-Excel restarts on its own after a 3-second countdown. Close the updater window to skip the restart.

### Fixed

- Dragging a file over the window no longer makes it stutter.
- A file dropped while the **Presets** page is open now loads into the preset editor too; only the **Processing** list used to get it.

## 1.6.1 — 2026-12-16

### New

- `Flash-Excel.exe update` checks for updates manually, displays download progress and opens the native installer. Add `--debug` to diagnose network, proxy or certificate errors in the console.
- When the update server can't be reached, the footer now says so instead of showing nothing. Hover the message to see the error.

### Fixed

- **Reorder columns** now keeps its list and count in sync with the columns available after the preceding actions. Newly available columns appear at the end, while the order chosen for the others is preserved.
- Presets with a partial column order show the full list when opened and keep it the next time you select **Save**.

## 1.6.0 — 2026-11-30

### New

- `Flash-Excel.exe --help` and `-h` show the options and commands without opening the window, even without `--preset`.
- `Flash-Excel.exe --version` and `-v` show the application version.
- `Flash-Excel.exe docs` opens this documentation in your default browser, or prints its address when no browser can be opened.
- `--input` can be repeated, once per source file.

## 1.5.1

### New

- The footer **Documentation** link opens this documentation, in French when the interface is in French.
- The documentation is available in English and in French. Use the language selector at the top of each page.

## 1.5.0 — 2026-10-18

### New

- The footer shows a **Repository** link to the Flash-Excel project on GitHub.
- The run panel on the **Processing** page can be resized, and keeps its width the next time you open Flash-Excel.

### Improved

- New application icon and new icons for Excel and CSV files.

### Fixed

- Window preferences are now kept between sessions instead of being reset at every start.

## 1.4.0 — 2026-10-18

!!! warning "Presets saved before 1.4.0 and CSV files"
    CSV separators are now detected automatically, but presets saved by earlier versions contain `csv_separator = ";"`, which keeps forcing semicolons. If such a preset reads a comma-separated file as a single column, delete that line from the preset file. See [Troubleshooting](troubleshooting.md#csv-source-single-column).

### New

- Process several files in one run. Select or drop several files on the **Processing** page; each file has its own status in the queue, and **On error** › **Stop all** ends the whole run.
- Drop files onto the window, on the **Processing** and **Presets** pages.
- **Preview** shows the result of a preset on the first 100 rows without writing anything. See [Preview a transformation](tasks/run/preview-a-transformation.md).
- **Configure execution** creates a daily Windows scheduled task or a `.cmd` launcher for a preset and its files. See [Schedule a preset](tasks/automate/schedule-a-preset.md).
- Command-line mode: `Flash-Excel.exe --preset … --input …` runs a preset without opening the window. See [Command line](reference/command-line.md).
- **Read-only preset sources** in **Settings**: list presets from shared folders next to your own. See [Use shared preset folders](tasks/presets/use-shared-preset-folders.md).
- **CSV output** in **Settings**: choose the separator and decimal mark of output CSV files. **Auto** follows your Windows regional settings, so output files open in columns in Excel.
- New preset option `csv_decimal_comma` to read `1,5` as a number in CSV source files.

### Improved

- The separator of CSV source files is detected automatically instead of always being `;`.
- Column types of CSV files are guessed from every row, so a column that turns to text further down no longer makes the whole load fail.
- Loading a large Excel template no longer freezes the window.
- A damaged preset stays in the list, marked **unreadable**, instead of disappearing.
- **Save** tells you when steps were refused and left out of the file.
- Output files go to `Documents\flash-excel\output` by default, and the **Destination folder** field shows that full path.
- **Filter rows** with **contains** matches the text exactly as typed: `C++` no longer matches `C+ dev`.
- A non-numeric value in a filter on a numeric column gives a clear message.
- The palette cards in **Settings** preview the selected mode.

### Fixed

- Presets using **Value above** or **Value below** in **Fill empty cells** could not be read back after saving and vanished from the list.
- The template file name was lost each time a preset was saved.
- Renaming a preset could lose it if the save failed, and two names differing only by punctuation overwrote each other.
- Without a chosen destination, output files were written to the installation folder and lost at the next update.
- A run on a file locked by Excel with **On error** › **Ignore** never ended.
- `DROITE(column, 0)` returned the whole text instead of an empty text.

## 1.3.2

Maintenance version with no user-visible changes. It was not distributed through automatic updates.

## 1.3.1 — 2026-10-09

### New

- Editors for **Drop columns** and **Fill empty cells** on the **Presets** page.

### Improved

- The descriptions and examples of the computed column functions, and the messages of the **Presets** page, are translated into French.

## 1.3.0 — 2026-09-30

!!! warning "Settings reset when moving to 1.3.0"
    Settings moved to a new location and were not carried over: palette, mode and language return to their defaults once. Presets are carried over automatically.

### New

- An application log file records starts, runs and errors, in `%LOCALAPPDATA%\flash-excel\logs`. Start with `--debug` for more detail.
- Flash-Excel starts in the language chosen in the installer.

### Improved

- Your data now lives outside the installation folder, so updates and uninstalling no longer touch it: presets in `Documents\flash-excel\presets` (OneDrive redirection included), settings in `%APPDATA%\flash-excel`. Presets from earlier versions are copied there on the first start. See [Data locations](reference/data-locations.md).
- If the settings name a palette that does not exist, Flash-Excel uses the default palette instead of showing no colours.

### Fixed

- The automatic update to 1.2.3 could fail; it now installs correctly.

## 1.2.3 — 2026-07-16

### New

- Reorder columns by drag and drop in **Reorder columns**.
- The computed column editor has an edit button for each column and chips to insert separators (`_`, `-`, `/`, `.`, space).

### Improved

- Renaming a column, or a computed column, updates the steps that come after it.
- The **Console** and the preset summary show step names as in the editor, for example **Rename columns** instead of `rename_columns`.
- **Console** messages are translated.
- True/false values in Excel output follow the interface language: `True`/`False` in English, `VRAI`/`FAUX` in French.
- All the texts of the step editors are translated.

### Fixed

- The installed application could fail to read `.xlsx` files.

## 1.2.2 — 2026-07-13

### New

- Computed columns can use columns whose names contain spaces or symbols, written `[Column Name]`. The editor adds the brackets for you.
- The **Console** has a **Step** filter.

### Fixed

- Step messages in the **Console** were cut off.

## 1.2.1 — 2026-07-12

### Fixed

- The navigation menu and the footer were not translated.
- The preset list on the **Processing** page did not show presets created or deleted since the start.
- The **Settings** icon in the menu showed a sun instead of a gear.

## 1.2.0 — 2026-07-04

### New

- When a new version is available, an **Update to v*X.Y.Z*** link appears in the footer and installs it in one click. Updates are signed and verified before installation. See [Automatic updates](concepts/automatic-updates.md).
- The current version number is shown in the footer.

## 1.1.0 — 2026-06-02

### New

- Windows installer that installs Flash-Excel for the current user, without administrator rights.
- First version of automatic updates.
- Application icon.

## 1.0.0 — 2026-06-01

### New

- New interface with a **Processing** page to run presets and a **Presets** page to build them, with an editor for each kind of step.
- Colour palettes and interface settings.
