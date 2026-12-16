# Backlog — Flash-Excel

> State checked on **2026-12-07** on `main` (release 1.6.0).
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
validation. Issues #31 and #34 above already cover tooling and import contracts.

### Blocking

- [ ] Prevent output from overwriting the source spreadsheet · 01-ARCH-001 · [#38](https://github.com/neuraaak/Flash-Excel/issues/38)

### Major

- [ ] Honor desktop cancellation before writing the current file · 01-ARCH-002 · [#37](https://github.com/neuraaak/Flash-Excel/issues/37)
- [ ] Accept uppercase spreadsheet extensions in keep output mode · 01-ARCH-003 · [#36](https://github.com/neuraaak/Flash-Excel/issues/36)
- [ ] Run Flash-Excel CI on Windows with the pinned Python version · 01-CONF-002 · [#47](https://github.com/neuraaak/Flash-Excel/issues/47)
- [ ] Bound source reads for the 100-row transformation preview · 01-PERF-001 · [#43](https://github.com/neuraaak/Flash-Excel/issues/43)
- [ ] Read only the first worksheet when loading column metadata · 01-PERF-002 · [#44](https://github.com/neuraaak/Flash-Excel/issues/44)
- [ ] Honor zero-based worksheet indexes in the Excel loader · 01-QUAL-001 · [#39](https://github.com/neuraaak/Flash-Excel/issues/39)
- [ ] Reject unknown boolean filter values · 01-QUAL-002 · [#41](https://github.com/neuraaak/Flash-Excel/issues/41)
- [ ] Isolate application settings from the user's profile during tests · 01-QUAL-003 · [#42](https://github.com/neuraaak/Flash-Excel/issues/42)
- [ ] Run the processing event tests in the JavaScript quality gate · 01-QUAL-004 · [#40](https://github.com/neuraaak/Flash-Excel/issues/40)

### Minor

- [ ] Document Python 3.14 as the Flash-Excel application target · 01-CONF-001 · [#45](https://github.com/neuraaak/Flash-Excel/issues/45)
- [ ] Emit SPDX license metadata in the build wheel · 01-CONF-003 · [#48](https://github.com/neuraaak/Flash-Excel/issues/48)
- [ ] Remove the typed-library classifier from the desktop application · 01-CONF-004 · [#46](https://github.com/neuraaak/Flash-Excel/issues/46)
