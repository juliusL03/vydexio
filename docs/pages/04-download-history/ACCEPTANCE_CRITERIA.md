# 04 · Download History — Acceptance Criteria

## Design

- [ ] Matches `3:2790` with sections `3:2992`, `3:2996`, `3:3006`, `3:3015`, `3:3131`.
- [ ] Empty state matches `3:4472`; no-match state matches `3:14607`.
- [ ] Filtered states match `3:9012` / `3:11609`; sorted states `3:12031` / `3:12242`.
- [ ] Sort menu matches `3:10112` (280×380).
- [ ] Table typography 13px body / 11px header; outcome badge colors from `DESIGN_TOKENS.md`.

## Behavior

- [ ] Search is debounced and runs in SQL; the renderer never filters a fully loaded array.
- [ ] `%`, `_`, and quotes in the search box are treated literally (no SQL injection, no wildcard surprises).
- [ ] Filters combine with AND; clearing filters restores the unfiltered list.
- [ ] Cursor pagination never duplicates or skips rows, including when new rows are inserted mid-session.
- [ ] Removing an entry does not delete the file, and the copy says so.
- [ ] Clearing history requires confirmation and reports the count.
- [ ] Opening a missing file is disabled with a reason.

## States

- [ ] `never` vs `no-matches` empty states are distinct and correct.
- [ ] Load-more shows progress and disables during the request.
- [ ] Failed rows expose the error reason without breaking the row layout.
- [ ] 1 000-row dataset remains responsive (no jank on filter change).

## Quality

- [ ] Keyboard: `/` focuses search, `↑/↓` navigates rows, `Enter` opens.
- [ ] Table has proper semantics (`table`, `th`, `scope`) or equivalent ARIA grid roles.
- [ ] Tests: query builder, LIKE escaping, pagination stability, empty-vs-no-match.
- [ ] E2E: complete → search → open → remove → clear.

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:2790` | pending |
| SQL injection | parameterized-query test | pending |
| Pagination | synthetic 1 000 rows | pending |
