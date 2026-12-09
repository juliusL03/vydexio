# 06 · Settings — Acceptance Criteria

## Design

- [ ] Matches `3:748`: intro `3:2007`, nav `3:2010`, groups `3:2015`, actions `3:2087`.
- [ ] Processing/storage variant matches `3:844`; folder section `3:1036`; saved state `3:1132`.
- [ ] Folder dialog matches `3:4941` (480×325); preference menu `3:13215` if a select uses it.
- [ ] Row typography 14 label / 12 description; controls aligned consistently.
- [ ] Save/Reset bar stays visible while the pane scrolls.

## Behavior

- [ ] Every listed setting persists across restart.
- [ ] Folder changes are validated before persisting; invalid paths never replace a working folder.
- [ ] Changing the download folder does not move or delete existing files (copy says so).
- [ ] Save is disabled when nothing is dirty and while a save is in flight.
- [ ] Concurrency applies to newly scheduled jobs only.
- [ ] Clear temp files touches only the app-managed temp directory and reports bytes freed.
- [ ] Theme toggle applies immediately (documented exception to the Save model).

## States

- [ ] Inline folder error renders and clears correctly.
- [ ] Reset requires confirmation and preserves the download folder.
- [ ] Corrupted store falls back to defaults with a single warning.
- [ ] Saved toast appears once per successful save (no duplicate from event + mutation).

## Quality

- [ ] Fully keyboard operable; `Cmd/Ctrl+S` saves.
- [ ] Every control has a programmatic label; errors are announced with `aria-live`.
- [ ] Tests: validation, dirty state, revert-on-error, persistence.
- [ ] E2E: change concurrency → save → restart → value retained.

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:748` | pending |
| Folder validation | manual: unwritable dir, file-as-dir, removed volume | pending |
| Persistence | restart test | pending |
