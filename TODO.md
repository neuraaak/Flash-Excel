# Backlog — Flash-Excel

> State checked on **2026-12-16** on `main` (release 1.6.0).
> Each item links to its GitHub issue, which holds the detailed scope.
> Finished items are removed.

---

## Tooling — alignment with hydrus-media-bridge

### Consistency

- [ ] Cover the `core`, `io` and `ui` layers with import-linter contracts;
  there is only one contract today
  ([#34](https://github.com/neuraaak/Flash-Excel/issues/34)).

## Documentation

- [ ] Migrate the site from Material for MkDocs to Zensical before
  2027-05-05; the bilingual site (mkdocs-static-i18n) is the main risk
  ([#26](https://github.com/neuraaak/Flash-Excel/issues/26)).

## Senior Dev audit

Findings from the review of `2733cbf`. Python checks target the runtime pinned
in `.python-version` (currently 3.14.10) across development, CI and release
validation. Issue #34 above already covers import contracts.

### Major

- [ ] Run Flash-Excel CI on Windows with the pinned Python version · 01-CONF-002 · [#47](https://github.com/neuraaak/Flash-Excel/issues/47)
