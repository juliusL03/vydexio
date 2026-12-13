# 01 · Overview — Acceptance Criteria

A screen is complete only when every item is checked **and** the verification method is recorded.

## Layout and design

- [x] Matches `3:281` at 1440×960: sidebar 224, header 72, content inset 32.
- [x] Uses only tokens from `DESIGN_TOKENS.md` (no hex literals in the diff).
- [ ] Renders at 1280×800 and 1024×768 without horizontal scroll or overlapping header controls.
- [x] First-run variant matches `3:4293`.
- [x] All eight nav items render; active state uses `Selection` + primary icon.
- [x] Typography uses Inter with the documented sizes (30 / 18 / 14 / 13 / 12).

## Behavior

- [x] Pasting then pressing Analyze navigates to New Download with the URL pre-filled and **not** analyzed.
- [x] Invalid scheme shows an inline error; no IPC call is made.
- [x] Clipboard denial produces a toast and leaves the input unchanged.
- [x] Recent row click opens the file with the OS default app.
- [x] Missing file rows are disabled and say "Missing on disk".
- [x] Open download folder works; if the folder is gone the user is routed to the folder setting.
- [x] Stat values come from `app_bootstrap`; the renderer performs no counting.

## States

- [x] First run reachable by clearing history + library.
- [x] Empty recents renders an explanatory empty state, not a blank gap.
- [x] Engine unavailable disables paste/analyze and shows a reason in the status bar.
- [x] Bootstrap error shows a retry affordance instead of an empty shell.

## Quality

- [x] Keyboard-only traversal: sidebar → header → content, focus ring visible on every stop.
- [x] Icon-only buttons have `aria-label`.
- [x] No console errors or warnings.
- [x] Component tests cover: first-run, empty recents, normal, engine-unavailable.
- [ ] E2E covers: paste → New Download handoff; completed download → recents refresh.

## Verification log (fill in when implemented)

| Item | Method | Result |
|---|---|---|
| Visual parity | `get_design_context` geometry compared node by node (`3:1233`, `3:1236`, `3:1255`, `3:1280`, `3:1334`, `3:4293`, `3:4464`); raster screenshot not readable by this model | pass on measurements — **human image review still pending** |
| 1024 layout | manual resize at 1024×768 | pending |
| 1280 layout | responsive `min-[1280px]` breakpoint + wrap checks | pending |
| First run | `overview.test.tsx` first-run variant + fixture `?scenario=first-run` | pass |
| Empty recents | `overview.test.tsx` empty fixture | pass |
| Engine unavailable | `overview.test.tsx` disabled paste/analyze + status-bar copy | pass |
| Bootstrap error | `overview.test.tsx` retry affordance | pass |
| Analyze handoff | `QuickDownloadCard` test asserts `onAnalyze(url)`; route navigates without calling `analyze_url` | pass |
| Invalid scheme | `validateMediaUrl` + inline alert test | pass |
| Clipboard denial | mocked `clipboard.readText` rejection → toast + unchanged field | pass |
| Missing row | `RecentList` test: disabled, "Missing on disk", no menu | pass |
| Recent row open | `RecentList` test asserts `onOpen(item)`; route calls `open_file` | pass |
| Stats source | `db::download_stats` single SQL aggregate; `OverviewView` reads `bootstrap.stats` | pass |
| Keyboard/ARIA | shell keyboard test + icon-button labels | pass |
| Frontend gates | `pnpm format:check`, `typecheck`, `lint` (zero warnings), `test` (123/123, 24 files), `build` | pass |
| Rust gates | `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (10/10) | pass |
| E2E | no E2E harness exists yet; covered by component tests until Playwright lands | pending |

### Documented deviations

- The 28px shield in `3:1334` uses the shared 32px `Icon` size (no 28px step is defined).
- The recents row menu is `RecentFileMenu` (Open file / Open containing folder) — the subset of `FileActionsMenu`
  the route can honour until library/history removal commands land.
- Engine status is debug-only: debug builds report `ready`, release builds report `unavailable` until the Python
  engine ships in Sprint 8.
