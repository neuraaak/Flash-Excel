# Backlog — Flash-Excel

> State checked on **2026-12-07** on `main` (release 1.6.0).
> Each item links to its GitHub issue, which holds the detailed scope.
> Finished items are removed.

---

## Tooling — alignment with hydrus-media-bridge

### Fixes

- [ ] Put the `security` parser first in `commit_parsers` in `cliff.toml`:
  in last position it never matches
  ([#35](https://github.com/neuraaak/Flash-Excel/issues/35)).

### Hardening

- [ ] Align the pre-commit hooks with the toolchain: ruff v0.17.x,
  pre-commit-hooks v6, `detect-private-key`, the `{{ project_slug }}`
  placeholder; optional `mkdocs build --strict` hook
  ([#32](https://github.com/neuraaak/Flash-Excel/issues/32)).
- [ ] Audit the locked dependencies with `pip-audit` in the `security` task
  and the CI job
  ([#27](https://github.com/neuraaak/Flash-Excel/issues/27)).

### Consistency

- [ ] Make the poe tasks consistent: uv executor, `help` on every task,
  `fix` and `pre-commit` tasks, concise ty output, bandit with
  `-c pyproject.toml`
  ([#33](https://github.com/neuraaak/Flash-Excel/issues/33)).
- [ ] Raise the tooling floors (pnpm 11.29, upper bounds in `engines`,
  `dev`/`test` groups) and drop the unused `build` and `twine`
  ([#31](https://github.com/neuraaak/Flash-Excel/issues/31)).
- [ ] Cover the `core`, `io` and `ui` layers with import-linter contracts;
  there is only one contract today
  ([#34](https://github.com/neuraaak/Flash-Excel/issues/34)).

## Documentation

- [ ] Migrate the site from Material for MkDocs to Zensical before
  2027-05-05; the bilingual site (mkdocs-static-i18n) is the main risk
  ([#26](https://github.com/neuraaak/Flash-Excel/issues/26)).
