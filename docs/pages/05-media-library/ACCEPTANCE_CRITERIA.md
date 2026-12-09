# 05 · Media Library — Acceptance Criteria

## Design

- [ ] Matches `3:3134`: intro `3:3336`, tools `3:3342`, filters `3:3358`, grid `3:3367`, footer `3:3466`.
- [ ] List view matches `3:9223`; empty matches `3:4687`; preview matches `3:5110`.
- [ ] Filtered states match `3:12453` / `3:12650`; deletion toast matches `3:12847`.
- [ ] Grid stays within the 1152px content width; 16px gaps; 12px card radius.
- [ ] Duration overlay and meta use 12px secondary text.

## Behavior

- [ ] Grid/list preference persists across restarts.
- [ ] Search and filters run in SQL, not in the renderer.
- [ ] Deleting a file requires confirmation, uses the OS trash, and removes the row only after success.
- [ ] Files deleted outside the app are marked "Missing on disk" after refresh — never silently dropped.
- [ ] Open/reveal are disabled for missing files and for paths outside the approved root.
- [ ] Footer totals match the DB and update after delete/refresh.

## States

- [ ] `empty` and `no-matches` are distinct.
- [ ] Scan in progress is visible without blocking interaction.
- [ ] Preview handles video, audio, and image; unsupported codecs offer "Open in default app".
- [ ] 500 items render without jank; pagination or virtualization present above 100.

## Quality

- [ ] Keyboard: `/`, `Space`, `Enter`, `Delete`, arrow navigation all work in grid and list.
- [ ] Cards expose an accessible name including title and kind; preview is a labelled dialog.
- [ ] Tests: sort/filter, missing state, delete flow, preview navigation.
- [ ] E2E: search → filter → list view → preview → delete → confirm.

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:3134` | pending |
| Trash semantics | manual on macOS + Windows | pending |
| 500-item performance | synthetic dataset | pending |
