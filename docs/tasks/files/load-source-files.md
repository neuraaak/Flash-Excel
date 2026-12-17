# Load source files

Load the Excel or CSV files you want to transform on the **Processing** page. You can load one file or a whole batch that a preset processes one after the other.

## 🔧 Prerequisites

- Files in a supported format: `.xlsx`, `.xls`, `.xlsm` or `.csv`. See [File formats](../../reference/file-formats.md).
- For a batch, files with the same column layout: the step lists are built from the first file only.

## 📝 Steps

=== "Pick the files"

    1. In the sidebar, select **Processing**.
    2. Click the drop zone **Drop your Excel/CSV files here — or click to browse**.
    3. In the file dialog, select one file, or several with ++ctrl++ or ++shift++, then confirm.

=== "Drag and drop"

    1. In the sidebar, select **Processing**.
    2. Drag one or several files from the Windows Explorer over the window: it shows **Drop your files to load them**. Drop them anywhere.

    The files appear in the list at once; the number of columns of the first one follows a moment later.

    Files Flash-Excel cannot read are left out of the list.

To add more files, select **Add files** above the list, or drop them on the window: they join the list, even when they come from different folders. A file already in the list is not added twice, and a short note above the list says how many files were added. To remove one file, select **×** on its row. To empty the list, select **Clear**. These actions are unavailable while a run is in progress.

## ✅ Result

Under **Input file**, each file appears as a row with its name, size and the status **Pending**. The header shows the number of files, for example **3 file(s)**, and the first row also shows its number of columns.

!!! note "How Flash-Excel reads the files"
    Only the first sheet of an Excel workbook is read. For a CSV file, the column separator is detected automatically, unless the preset file sets one (see [Preset file](../../reference/preset-file.md)).

## ➡️ Next steps

- [Preview a transformation](../run/preview-a-transformation.md)
- [Run a preset](../run/run-a-preset.md)
- If a file is refused, see [Unsupported file format](../../troubleshooting.md#unsupported-file-format); if a CSV loads as one column, see [A CSV source loads as a single column](../../troubleshooting.md#csv-source-single-column).
