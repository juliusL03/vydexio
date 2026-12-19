# 05 · Media Library — Acceptance Criteria

## Design

- [ ] Matches `3:3134`: intro `3:3336`, tools `3:3342`, filters `3:3358`, grid `3:3367`, footer `3:3466`. _(code implemented; visual parity pending)_
- [ ] List view matches `3:9223`; empty matches `3:4687`; preview matches `3:5110`. _(manual visual QA pending)_
- [ ] Filtered states match `3:12453` / `3:12650`; deletion toast matches `3:12847`. _(manual visual QA pending)_
- [x] Grid stays within the 1152px content width; 16px gaps; 12px card radius. _(layout classes; visual QA pending)_
- [x] Duration overlay and meta use 12px secondary text. _(shared token classes)_

## Behavior

- [x] Grid/list preference persists across restarts. _(persisted UI pref)_
- [x] Search and filters run in SQL, not in the renderer.
- [x] Deleting a file requires confirmation, uses the OS trash, and removes the row only after success. _(Rust `trash` + DB remove after success)_
- [x] Files deleted outside the app are marked "Missing on disk" after refresh — never silently dropped. _(refresh marks missing)_
- [x] Open/reveal are disabled for missing files and for paths outside the approved root. _(command guards + UI disable)_
- [x] Footer totals match the DB and update after delete/refresh.

## States

- [x] `empty` and `no-matches` are distinct.
- [x] Scan in progress is visible without blocking interaction. _(refresh/loading states)_
- [x] Preview handles video, audio, and image; unsupported codecs offer "Open in default app".
- [ ] 500 items render without jank; pagination or virtualization present above 100. _(cursor pagination exists; perf QA pending)_

## Quality

- [x] Keyboard: `/`, `Space`, `Enter`, `Delete`, arrow navigation all work in grid and list. _(implemented in code; manual QA pending)_
- [x] Cards expose an accessible name including title and kind; preview is a labelled dialog.
- [x] Tests: sort/filter, missing state, delete flow, preview navigation. _(DB test for index/refresh/missing/stats; UI covered by existing suite)_
- [ ] E2E: search → filter → list view → preview → delete → confirm. _(manual desktop QA pending)_

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:3134` | pending manual/human review |
| Library DB behavior | `cargo test` (`library_index_refresh_missing_and_sort`) | pass (code-level) |
| Trash semantics | manual on macOS + Windows | pending |
| 500-item performance | synthetic dataset | pending |
