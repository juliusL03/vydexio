# 06 · Settings — Acceptance Criteria

## Design

- [ ] Matches `3:748`: intro `3:2007`, nav `3:2010`, groups `3:2015`, actions `3:2087`. _(code implemented; visual parity pending)_
- [ ] Processing/storage variant matches `3:844`; folder section `3:1036`; saved state `3:1132`. _(manual visual QA pending)_
- [ ] Folder dialog matches `3:4941` (480×325); preference menu `3:13215` if a select uses it. _(native/dialog components used; visual QA pending)_
- [x] Row typography 14 label / 12 description; controls aligned consistently. _(token classes)_
- [x] Save/Reset bar stays visible while the pane scrolls. _(sticky footer)_

## Behavior

- [x] Every listed setting persists across restart. _(store-backed Rust settings)_
- [x] Folder changes are validated before persisting; invalid paths never replace a working folder. _(Rust validation)_
- [x] Changing the download folder does not move or delete existing files (copy says so).
- [x] Save is disabled when nothing is dirty and while a save is in flight.
- [x] Concurrency applies to newly scheduled jobs only. _(scheduler reads settings)_
- [x] Clear temp files touches only the app-managed temp directory and reports bytes freed.
- [x] Theme toggle applies immediately (documented exception to the Save model).

## States

- [x] Inline folder error renders and clears correctly.
- [x] Reset requires confirmation and preserves the download folder.
- [x] Corrupted store falls back to defaults with a single warning. _(settings normalization/fallback code)_
- [x] Saved toast appears once per successful save (no duplicate from event + mutation).

## Quality

- [x] Fully keyboard operable; `Cmd/Ctrl+S` saves.
- [x] Every control has a programmatic label; errors are announced with `aria-live`.
- [x] Tests: validation, dirty state, revert-on-error, persistence. _(settings-model unit tests; Rust settings/db tests)_
- [ ] E2E: change concurrency → save → restart → value retained. _(manual desktop QA pending)_

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:748` | pending manual/human review |
| Folder validation | manual: unwritable dir, file-as-dir, removed volume | pending |
| Persistence | restart test | pending |
| Dirty/save model | `settings-model.test.ts` | pass (code-level) |
