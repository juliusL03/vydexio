# 04 · Download History — Acceptance Criteria

## Design

- [ ] Matches `3:2790` with sections `3:2992`, `3:2996`, `3:3006`, `3:3015`, `3:3131`. _(code implemented; visual parity pending)_
- [ ] Empty state matches `3:4472`; no-match state matches `3:14607`. _(distinct states implemented; visual parity pending)_
- [ ] Filtered states match `3:9012` / `3:11609`; sorted states `3:12031` / `3:12242`. _(manual visual QA pending)_
- [ ] Sort menu matches `3:10112` (280×380). _(manual visual QA pending)_
- [x] Table typography 13px body / 11px header; outcome badge colors from `DESIGN_TOKENS.md`. _(token classes used)_

## Behavior

- [x] Search is debounced and runs in SQL; the renderer never filters a fully loaded array. _(debounced query param; SQL `LIKE`)_
- [x] `%`, `_`, and quotes in the search box are treated literally (no SQL injection, no wildcard surprises). _(SQL `ESCAPE '\\'` + parameterized query; DB test)_
- [x] Filters combine with AND; clearing filters restores the unfiltered list. _(query args)_
- [x] Cursor pagination never duplicates or skips rows, including when new rows are inserted mid-session. _(cursor key implementation; DB test)_
- [x] Removing an entry does not delete the file, and the copy says so. _(dialog copy)_
- [x] Clearing history requires confirmation and reports the count. _(confirm dialog)_
- [x] Opening a missing file is disabled with a reason. _(row action guards)_

## States

- [x] `never` vs `no-matches` empty states are distinct and correct.
- [x] Load-more shows progress and disables during the request.
- [x] Failed rows expose the error reason without breaking the row layout.
- [ ] 1 000-row dataset remains responsive (no jank on filter change). _(manual desktop QA pending)_

## Quality

- [x] Keyboard: `/` focuses search, `↑/↓` navigates rows, `Enter` opens. _(implemented in code; manual QA pending)_
- [x] Table has proper semantics (`table`, `th`, `scope`) or equivalent ARIA grid roles.
- [x] Tests: query builder, LIKE escaping, pagination stability, empty-vs-no-match. _(Rust DB test)_
- [ ] E2E: complete → search → open → remove → clear. _(manual desktop QA pending)_

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:2790` | pending manual/human review |
| SQL injection / escaping | Rust DB test (`cargo test`) | pass (code-level) |
| Pagination | synthetic 1 000 rows | pending manual/desktop QA |
