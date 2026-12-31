# Update Flash-Excel

Install a new version of Flash-Excel from inside the application, without downloading an installer again.

## 🔧 Prerequisites

- Flash-Excel installed with the installer. See [Get started](../../get-started.md).
- An internet connection when Flash-Excel starts.
- No run in progress: Flash-Excel closes during the update.

## 📝 Steps

1. Start Flash-Excel. It checks for a new version when it opens.
2. When a new version exists, a link **Update to v<version>** appears at the bottom right of the window, next to the current version number. Select it.
3. The link reads **Updating…** while the new version downloads.
4. A separate update window follows your system theme and shows installation progress with Flash-Excel's green accent. Flash-Excel closes while the update is installed.
5. When installation finishes, restart Flash-Excel from the update window.

## ✅ Result

The version number at the bottom right of the window shows the new version.

Your presets, settings and output files are kept: they are stored outside the installation folder. See [Data locations](../../reference/data-locations.md).

!!! note "No update link"
    Without a link or a message, you already have the latest version. When the footer shows **Update server unreachable**, select **Download the v<version> installer** next to **Repository**, if a newer version exists, and run the installer. All the installers are on the [Releases page](https://github.com/neuraaak/Flash-Excel/releases/latest).

To check manually and see errors in a console, close Flash-Excel and run `Flash-Excel.exe update --debug` from a terminal. The command displays download progress and opens the same native installation window when an update is available. See [Manual update](../../reference/command-line.md#manual-update).

## ➡️ Next steps

- [Automatic updates](../../concepts/automatic-updates.md) — how updates are checked and verified.
- [Release notes](../../release-notes.md) — what changed in each version.
