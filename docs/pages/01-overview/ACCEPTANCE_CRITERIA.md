# 01 · Overview — Acceptance Criteria

A screen is complete only when every item is checked **and** the verification method is recorded.

## Layout and design

- [ ] Matches `3:281` at 1440×960: sidebar 224, header 72, content inset 32.
- [ ] Uses only tokens from `DESIGN_TOKENS.md` (no hex literals in the diff).
- [ ] Renders at 1280×800 and 1024×768 without horizontal scroll or overlapping header controls.
- [ ] First-run variant matches `3:4293`.
- [ ] All eight nav items render; active state uses `Selection` + primary icon.
- [ ] Typography uses Inter with the documented sizes (30 / 18 / 14 / 13 / 12).

## Behavior

- [ ] Pasting then pressing Analyze navigates to New Download with the URL pre-filled and **not** analyzed.
- [ ] Invalid scheme shows an inline error; no IPC call is made.
- [ ] Clipboard denial produces a toast and leaves the input unchanged.
- [ ] Recent row click opens the file with the OS default app.
- [ ] Missing file rows are disabled and say "Missing on disk".
- [ ] Open download folder works; if the folder is gone the user is routed to the folder setting.
- [ ] Stat values come from `app_bootstrap`; the renderer performs no counting.

## States

- [ ] First run reachable by clearing history + library.
- [ ] Empty recents renders an explanatory empty state, not a blank gap.
- [ ] Engine unavailable disables paste/analyze and shows a reason in the status bar.
- [ ] Bootstrap error shows a retry affordance instead of an empty shell.

## Quality

- [ ] Keyboard-only traversal: sidebar → header → content, focus ring visible on every stop.
- [ ] Icon-only buttons have `aria-label`.
- [ ] No console errors or warnings.
- [ ] Component tests cover: first-run, empty recents, normal, engine-unavailable.
- [ ] E2E covers: paste → New Download handoff; completed download → recents refresh.

## Verification log (fill in when implemented)

| Item | Method | Result |
|---|---|---|
| Visual parity | compare with `get_screenshot(3:281)` | pending |
| 1024 layout | manual resize | pending |
| First run | manual + test | pending |
