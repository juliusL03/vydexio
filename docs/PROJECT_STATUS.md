# Project Status

> Update at the end of every milestone. Keep it short and current.

**Last updated:** 2026-12-25
**Phase:** **Sprint 14 code complete** (M10) · Sprint 15 hardening in progress · Sprint 16 packaging prep started (unsigned/private macOS) · `v0.2.0` release (browser + theme) · manual/visual QA pending

## Figma access

| Check | Result |
|---|---|
| MCP server | `figma` → `https://mcp.figma.com/mcp`, configured in project `opencode.json` |
| Auth | `whoami` — `julius legaspi`, Team plan, **Full** seat, `code_layers_enabled: true` |
| File | `B0NxWF7EMbXefskx9MrXlY` (VYDEXIO), read-only sessions `4b92414c-…` (Sprint 0), `9f79f9ca-…` (Sprints 3–4), `e5aec088-…` (Sprint 5), `2abbb605-…` (Sprint 6), `b1994572-…` (Sprint 7), `c5deb717-…` (light tokens) |
| Pages | 8 · **108 top-level frames** · 8 real screens · 8 dialog frames (the brief said 9 — see Sprint 4 notes) |
| Writes | None. The file was not modified. |

## Completed documentation

- [x] `AGENTS.md`, `docs/README.md`
- [x] `product/PRODUCT_OVERVIEW.md`
- [x] `IMPLEMENTATION_RULES.md`, `DECISIONS.md` (ADR-001…014), `CHANGELOG.md`
- [x] `templates/PAGE_IMPLEMENTATION_PROMPT.md`
- [x] `architecture/` — TECH_STACK, SYSTEM_ARCHITECTURE, PROJECT_STRUCTURE, DATA_FLOW, SECURITY, DATABASE_DESIGN, INTEGRATION_CONTRACTS
- [x] `design/` — FIGMA_AUDIT, SCREEN_INVENTORY, DESIGN_SYSTEM, DESIGN_TOKENS, COMPONENT_CATALOG
- [x] `roadmap/IMPLEMENTATION_ROADMAP.md` (Milestones 0–11)
- [x] `roadmap/SPRINT_PLAN.md` (18 one-week sprints, cut lines, risk register)
- [x] Page specs — 8 screens × 4 files (32 files)

## Approved architecture decisions

ADR-001 Tauri 2 · ADR-002 Python sidecar over stdio JSON-RPC · ADR-003 Rust owns SQLite ·
ADR-004 store vs DB split · ADR-005 capability allowlist · ADR-006 authorized sources only ·
ADR-007 Tailwind v4 tokens from Figma · ADR-008 TanStack Query + Zustand · ADR-010 no payments in MVP ·
ADR-013 native decorations · ADR-014 one-folder engine resource.

**ADR-009 (FFmpeg licensing)** is **Approved** — GPL build for private, non-distributed builds; supersede it before any
public distribution. **ADR-011** (unsigned artifacts) and **ADR-012** (Windows built in CI) are also approved.

## Current implementation milestone

**Unscheduled addition (2026-12-23) — Playlists / in-app player (code-complete, manual QA pending).** New
spec-driven `/playlists` screen (no Figma frame; ADR-015) with local playlist/folder/jam collections (SQLite migration
`0003_playlists.sql`), Tauri CRUD/list commands, and in-app audio/video playback (shuffle/previous/play/pause/next/mute/
volume/seek, auto-continue). Verified: `pnpm typecheck`, `pnpm test` (178/178), `cargo fmt`, `cargo clippy -D warnings`,
`cargo test` (50/50). Pending: manual desktop playback QA and a Figma frame/spec reconciliation.

**Milestone 1 — Sprint 2 complete (2026-12-10).** The full shell is implemented: measured sidebar (wordmark, nav,
storage, guest profile), 72px header with activity + icon buttons + platform controls, persistent local status bar,
scrollable page container, roving-tabindex keyboard nav, and the responsive 1440/1280/1024 insets. No domain feature
behaviour exists yet; the activity count and engine copy are presentational until `app_bootstrap` (Sprint 6).

**Milestone 2 — Sprint 3 complete (2026-12-11).** The Tier 0 primitives now exist under `src/components/ui/`: `Icon`
(28 Figma exports), `Button`, `Input`, `Badge`, `Switch`, `Select`, `Checkbox` (inferred), `Tooltip` (inferred) and
`ProgressBar`, each with state tests. A dev-only `/dev/components` gallery renders the palette, type scale and every
variant; `import.meta.env.DEV` lets Rollup drop the page from production builds. No page uses the primitives yet —
Sprint 4 adds overlays and feedback, then Sprint 5 begins composing screens.

**Milestone 2 — Sprint 4 complete (2026-12-12).** Overlays and feedback now exist: a `Dialog` primitive (portal,
Tab trap, Escape/scrim/close, focus restore, scroll lock), the eight designed dialogs with verbatim Figma copy, a
`ToastProvider`/`useToast` queue (max 3, 4 s, dismiss, polite live region), an anchored `Menu`/`MenuItem` with
Arrow/Home/End keyboard navigation, the three composed menus (file actions, date & sort, queue actions), and the
measured `EmptyState` panel. Destructive dialogs default focus to the safe action. All are exercised in the
`/dev/components` gallery and in tests. The brief's "9 dialogs" is a count discrepancy: `PAGE 04` has eight real
dialog frames; the design-system board adds the Information/Destructive types only.

**Milestone 2 — Sprint 5 complete (2026-12-12).** Data-display components now exist: `MediaThumb`, `MediaRow`,
`MediaCard`, `Table`, `StatCard`, `ViewToggle` and `Skeleton`, with the `bg-thumb` token measured from the media
previews. They are exercised by tests and the dev gallery; no page composes them yet.

**Milestone 3 — Sprint 6 complete (2026-12-13).** The first real screen is live. Rust owns the SQLite schema
(`0001_init.sql`), opens/migrates it at startup, loads settings from `tauri-plugin-store`, and exposes
`app_bootstrap`, `list_library`, `open_file` and `reveal_in_folder`. Bootstrap returns storage, a one-query
`stats` aggregate and a self-healing `firstRun` flag. The Overview composes `Welcome`, `QuickDownloadCard`
(handoff to `/new-download?url=…`, no inline analysis), the stats row, `RecentList` (44px rows, missing-file state,
per-row menu) and `WorkspaceCard`, plus first-run (`3:4293`), empty-recents, loading, engine-unavailable and
bootstrap-error states. TanStack Query (ADR-008) owns bootstrap/server state; deterministic fixtures drive the
browser preview (`?scenario=first-run|empty|engine-unavailable`).

**Milestone 4 — Sprint 7 complete (2026-12-13).** The New Download screen is implemented end to end against fixtures:
idle analyzer (`3:1348`) with paste and Cmd/Ctrl+V, cancellable analysis (`3:3640`), the designed failure surfaces
(`3:3767`/`3:3896`/`3:4025`) plus a network-error branch, and the ready state (`3:3467`/`3:4154`) with source summary,
format/audio selection, save footer and legal copy. The pure `newDownloadReducer` owns validation, request-id
cancellation, recommendation and submit blocking. Rust adds the authoritative URL policy (`url_policy.rs`:
scheme/credentials/blocked hosts, filename sanitizer), `analyze_url`, `start_download` (creates one `waiting` row),
`list_queue` and `choose_download_folder`; `db` gained `insert_download`/`list_queue`. Until Sprint 8, desktop
analysis returns typed `E_ENGINE_UNAVAILABLE` and every state is driven by `?analyze=…` fixtures.

**Milestone 5 — Sprint 8 complete (2026-12-14).** A real file now lands on disk. `engine/vydexio_engine/` is a
self-contained Python 3.12 package: NDJSON JSON-RPC loop with an env-token handshake and stderr-only logging;
`probe` through yt-dlp (normalized, best-first formats; audio targets; refusal classification into
`restricted`/`unavailable`/`unsupported`); `download` through an explicit yt-dlp argv into a hidden
`.vydexio-<jobId>` staging directory with line-based progress notifications, fsync, and an atomic rename; `cancel`
killing the process group before removing staging. Rust gained the `engine/` supervisor (`launch.rs` resolution
order, `process.rs` spawn + 5 s handshake + reader thread + restart + orphan sweep, `client.rs` typed calls,
`notifications.rs` progress/completion routing). `analyze_url` and `start_download` now reach the real engine, and
`cancel_download` is registered (UI wiring lands in Sprint 9). The SSRF guard resolves DNS and rejects private
answers; filenames and paths are sanitized on both sides. PyInstaller one-folder builds (`engine/build/`) are staged
by `scripts/build-engine.sh` into `src-tauri/engine-dist/` and bundled as the `engine` resource (ADR-014). CI now runs
the Python suite on macOS **and** Windows and builds the Windows sidecar before the NSIS installer (ADR-012).

**Milestone 6 — Sprint 9 code complete (2026-12-15).** The Download Queue screen is implemented with real job control.
Rust owns the queue lifecycle: FIFO scheduling with a concurrency limit (1–4, from settings), pause/resume/cancel/retry/
clear commands, startup reconciliation (`active`/`pausing`/`converting`/`canceling` → `interrupted`), and event
emission (`download:progress/updated/completed/failed`, `queue:changed`). The Python engine gained `pause` (stop the
yt-dlp process but keep the `.vydexio-<jobId>` staging dir and report resumable state); resume is a new download
request with `resume: true` when progress is resumable, otherwise a restart (progress/attempt reset). Startup partial
cleanup preserves `.vydexio-*` work dirs so paused/interrupted jobs can resume. The queue UI (`3:2434`) renders
filters/counts, live rows, per-row actions/menu, cancel confirmation, bulk pause/start/clear, empty state, and
keyboard shortcuts; it patches TanStack Query cache from Tauri events with local progress coalescing. Gates pass
(typecheck/lint/test/build, cargo fmt/clippy/test, pytest). **Manual desktop QA still pending:** real engine
pause/resume/cancel/retry flow, restart-mid-download recovery, event-storm (10 jobs) final-state integrity, and
non-resumable server showing “Restart” (not “Resume”).

**Milestone 7 — Sprint 10 code complete (2026-12-15).** Download History is implemented as a durable, queryable record.
Rust writes `history` rows on terminal download outcomes (completed/failed/canceled) and on restricted analyze results;
rows are idempotent per job/outcome. `list_history` provides cursor pagination (`(occurred_at,id)` / largest-key cursor)
with SQL `LIKE ... ESCAPE '\\'` search across title, source site, and file path, plus kind/outcome filters and
newest/oldest/largest sort. `remove_history_entry` and `clear_history` delete only history rows (files untouched).
The History page (`3:2790`) renders search, sort, kind/outcome filters, table rows with outcome badges/actions, footer
count + load more, and distinct never/no-matches empty states; clear-history uses a confirmation dialog that states files
are not deleted. Gates pass (typecheck/lint/test/build, cargo fmt/clippy/test, pytest). **Manual desktop QA still
pending:** 1,000-row paging/scroll behavior in the real app, real completed/failed/canceled/restricted rows appearing
after engine runs, and copy/open/reveal behavior against real files.

**Milestone 8 — Sprint 11 code complete (2026-12-18).** Media Library is implemented with SQLite-backed indexing,
search/filter/sort, card/list views, delete/reveal/open actions, and a refresh command. Gates passed; manual desktop QA
is pending for real indexing/removal/reveal behavior.

**Milestone 8 — Sprint 12 code complete (2026-12-19).** Settings is implemented with persisted store-backed
preferences, validated folder picking, temp clearing, immediate theme application, dirty/save/reset model, and
`Cmd/Ctrl+S`. Gates passed; manual desktop QA is pending for restart persistence, invalid folder cases, real temp clear,
and Figma `3:748` parity.

**Milestone 9 — Sprint 13 code complete (2026-12-19).** FFmpeg processing is wired for the LGPL-compatible audio
matrix (M4A/MP3/Opus/FLAC) with explicit argv and staged atomic outputs. Thumbnails use `-map 0:v:0` for video frames
and embedded audio cover art, with staged outputs and failure cleanup. Missing FFmpeg maps to `E_FFMPEG`; conversion
failures keep the source. A third-party notice/provenance file ships in the bundle. Engine tests pass (69/69).
**Manual QA pending:** real per-codec output, tagged audio cover art, and missing-FFmpeg behavior in the desktop app.
**Distribution blocker:** no FFmpeg binary is bundled; ADR-009 must be superseded before public distribution.

**Milestone 10 — Sprint 14 code complete (2026-12-19).** The Account screen is a local/free surface with no account,
price, launch date, checkout, telemetry, or network call. Rust exposes `get_entitlement` with the approved
`{ free, local, maxConcurrent: 4, audioConversion: true, bulkActions: false }` value; the only page-load IPC calls are
`get_entitlement` and `get_app_info`. Future Sign in and Activate rows are disabled, out of the tab order, and carry
tooltip reasons. Bundled third-party notices open in a local dialog, preserving the two-call allowlist. The Pricing
page is static presentation data with verbatim Figma mirror copy (`3:7345`/`3:7549`/`3:7753`/`3:7845`), a
Monthly/Yearly presentation toggle, disabled purchase/billing CTAs (tooltip + accessible reason, `tabIndex={-1}`), and
no IPC/fetch/payment SDK/waitlist/checkout. Route tests assert zero `invoke` and zero `fetch`.
**Pending:** human pixel review of `3:940` and pricing mirrors/canonicals, and desktop Account → Pricing → back QA.

**Sprint cadence:** 18 one-week sprints at 25–30 focused hours each. Projected v1.0-rc1 ≈ week of 2027-04-05
(mid-April 2027 with the holiday buffer). Cut lines and the full breakdown are in `roadmap/SPRINT_PLAN.md`.

## Sprint 1 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, type-checked rules) |
| `pnpm test` | pass — 4/4 (`AppShell` regions, nav order, routing, unknown-route fallback) |
| `pnpm build` | pass — Vite 8 production build; emitted CSS contains the Figma token values |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| `pnpm tauri dev` | launched; Vite ready and Rust binary ran |
| Debug bundle window geometry | `inner_size=2880×1920`, `scale=2.0` → **1440×960 logical**, matching the design frame |
| Capabilities | `core:default`, `dialog:default`, `store:default`, `opener:default` only — no shell |
| GitHub Actions `ci` workflow | **green** on `main` for the Sprint 2 commit (`1be7fd0`); both jobs pass — run [48483954746](https://github.com/juliusL03/vydexio/actions/runs/48483954746) |
| Remote | `juliusL03/vydexio`, **private**, `main` tracking `origin/main` |

## Sprint 2 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, zero warnings) |
| `pnpm test` | pass — **9/9** (regions, Figma nav order, header/status copy, routing, roving arrows + Space, unknown route, shell snapshot, Windows controls, macOS-native controls) |
| `pnpm build` | pass — Vite 8 production build (66 modules, CSS 20.0 kB) |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| Icons | 11 real Figma SVGs in `src/assets/icons/` (nav, header, folder, mark); strokes rewritten to `currentColor` at module scope |
| Capabilities | added `core:window:allow-close/minimize/toggle-maximize` for the Windows control cluster; still no shell/fs/http |
| Responsive | inset `px-4 xl:px-6 min-[1440px]:px-8`; activity indicator hidden below 1200px; `minmax(0,1fr)` prevents horizontal overflow |
| Snapshot | `src/components/shell/__snapshots__/AppShell.test.tsx.snap` |

## Sprint 3 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, zero warnings) |
| `pnpm test` | pass — **48/48 across 11 files** (Icon, Button, Input, Badge, Switch, Select, Checkbox, Tooltip, ProgressBar, gallery, shell) |
| `pnpm build` | pass — Vite 8 production build; CSS **26.17 kB** (gzip 6.21), JS **300.50 kB** (gzip 92.77) |
| Gallery exclusion | `Component gallery`, its section copy and all variant text are **absent** from `dist/assets/*.js`; only the route-title string remains |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| Icons | 28 real Figma SVGs in `src/assets/icons/`; strokes rewritten to `currentColor`, inline styles stripped at module scope |
| Primitives | `src/components/ui/{icon,button,input,badge,switch,select,checkbox,tooltip,progress}/` + `cx.ts`, one test file each |
| Gallery | `src/routes/dev-components/` wired behind `import.meta.env.DEV`; reachable at `#/dev/components` and printed by `scripts/dev.sh` |
| Progress styling | `.vy-progress` in `@layer components` (`global.css`) — native `<progress>`, no inline styles, CSP intact |
| Dependencies | **No new runtime packages.** No `class-variance-authority`; variants are typed records + `cx()` |

## Sprint 4 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, zero warnings) |
| `pnpm test` | pass — **78/78 across 16 files** (Sprint 3 primitives + Dialog, Dialogs, Menu, Toast, EmptyState, gallery) |
| `pnpm build` | pass — Vite 8 production build (CSS **27.81 kB** gzip 6.52, JS **302.29 kB** gzip 93.30) |
| Gallery exclusion | Dialog/Toast/Menu/EmptyState gallery copy is **absent** from `dist/assets/*.js`; only route-title strings remain |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| Dialog | `src/components/ui/dialog/Dialog.tsx` — portals to `document.body`, Tab/Shift+Tab trap, Escape/scrim/close, focus restore, `body.vy-modal-open` scroll lock |
| Designed dialogs | `src/components/dialogs/Dialogs.tsx` — eight frames (`3:4907`, `3:4924`, `3:4941`, `3:4963`, `3:4980`, `3:4997`, `3:5014`, `3:5031`) with copy read verbatim |
| Menus | `src/components/ui/menu/Menu.tsx` + `src/components/menus/Menus.tsx` — Arrow/Home/End, Escape/Tab/outside close, focus returned to trigger |
| Toasts | `src/components/ui/toast/Toast.tsx` + `toast-context.ts` — max 3 (oldest dropped), 4 s auto-dismiss, manual dismiss, `aria-live="polite"` |
| Empty state | `src/components/ui/empty-state/EmptyState.tsx` — 12px radius, `px-6 py-36`, 40px icon, 24px/600 title, optional 176×40 action |
| New tokens | `--text-dialog-title` 22px, `--text-empty-title` 24px, `--radius-dialog` 16px; `Icon` sizes 32/40 |
| Dependencies | **No new runtime packages.** |

## Sprint 5 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, zero warnings) |
| `pnpm test` | pass — **106/106 across 23 files** (previous suites + MediaThumb, MediaCard, MediaRow, Table, StatCard, ViewToggle, Skeleton) |
| `pnpm build` | pass — Vite 8 production build (CSS **30.82 kB** gzip 7.05, JS **302.32 kB** gzip 93.31) |
| Gallery exclusion | Data-display demo copy ("Showing 3 of 124 downloads", "Alpine escape.mp4", "Missing on disk", …) is **absent** from `dist/assets/*.js` |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| Thumb | `src/components/ui/media-thumb/MediaThumb.tsx` — `#29394A` fill, 8px radius, `fill`/`video`/`square`, kind glyphs, duration chip, missing overlay |
| Row / card | `src/components/ui/media-row/MediaRow.tsx` (80px / 44px, slot-driven, inside-`Table` ARIA roles) and `media-card/MediaCard.tsx` (370×242, hover menu) |
| Table | `src/components/ui/table/Table.tsx` + `table-context.ts` — 40px sticky header, ARIA roles, sortable headers with `aria-sort`, footer slot |
| Stats / toggle | `stat-card/StatCard.tsx` (30px/600 tabular value) and `view-toggle/ViewToggle.tsx` (40×40, `aria-pressed`) |
| Loading | `skeleton/Skeleton.tsx` — `Elevated` fill + pulse, decorative by default, optional `role="status"` label |
| New token | `--color-thumb` `#29394A` (`bg-thumb`), measured from `3:3370`/`3:9298` |
| Dependencies | **No new runtime packages.** |

## Sprint 6 evidence (verified)

| Check | Result |
|---|---|
| `pnpm format:check` | pass (Prettier 3) |
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, **zero warnings**) |
| `pnpm test` | pass — **123/123 across 24 files** (previous suites + OverviewView/QuickDownloadCard/RecentList/OverviewPage states + EmptyState inline) |
| `pnpm build` | pass — Vite 8 production build (CSS **31.68 kB** gzip 7.21, JS **356.36 kB** gzip 109.41) |
| Gallery exclusion | Overview production copy is intentionally present; the `#/dev/components` route stays dev-only |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| `cargo test` | pass — **10/10** (migrations/version log, first-run both directions, stats aggregate, cursor paging, escaped LIKE search, oldest sort, folder walk, settings defaults/clamping) |
| Rust IPC | `app_bootstrap`, `list_library`, `open_file`, `reveal_in_folder`; typed `AppError`; `{ args }` single-argument convention |
| Database | `src-tauri/src/db.rs` + `db/migrations/0001_init.sql`; WAL/synchronous/foreign_keys/busy_timeout; `rusqlite_migration` via `user_version` |
| Overview states | normal, first run, empty recents, engine unavailable, loading (`—`), bootstrap error + retry; fixtures selectable with `?scenario=…` |
| New dependency | `@tanstack/react-query` 5.108.7 (ADR-008); Rust adds `rusqlite`, `rusqlite_migration`, `fs2`, `serde`, `serde_json`, dev `tempfile` |
| Visual caveat | Raster screenshots are unreadable by the audit model; geometry comes from `get_design_context`. Human image review is still pending (see Blockers). |

## Sprint 7 evidence (verified)

| Check | Result |
|---|---|
| `pnpm format:check` | pass (Prettier 3) |
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, **zero warnings**) |
| `pnpm test` | pass — **159/159 across 26 files** (36 new: 22 reducer/helpers, 14 route/component) |
| `pnpm build` | pass — Vite 8 production build (CSS **32.95 kB** gzip 7.48, JS **384.75 kB** gzip 116.34) |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| `cargo test` | pass — **19/19** (7 URL policy, 2 download-row/queue, previous 10) |
| Rust IPC | adds `analyze_url`, `start_download`, `list_queue`, `choose_download_folder`; all `Result<T, AppError>` under `{ args }` |
| URL policy | `src-tauri/src/url_policy.rs` — `http(s)` only, no credentials, blocked local/private hosts, typed codes; percent-decoded title + filename sanitizer/output name |
| Database | `insert_download` persists the `waiting` row (incl. `total_bytes`); `list_queue` orders newest first; `settings::save` for the folder picker |
| Analysis states | six designed states + network error + submitting; fixtures `?analyze=video|audio|restricted|unavailable|unsupported|error|slow`, `?analyzeDelay=ms` |
| Submission | exactly one job per double click (ref + reducer guard); navigates to `/queue?job=<id>` |
| New dependencies | Rust `url` 2, `uuid` 1 (`v4`), `percent-encoding` 2. **No new JS runtime packages** |
| Visual caveat | Raster screenshots remain unreadable by the audit model; geometry/copy come from `get_design_context`. Human image review still pending |

## Sprint 14 evidence (verified)

| Check | Result |
|---|---|
| `pnpm format:check` | pass (Prettier 3; 4 pre-existing route files reformatted to clear gate) |
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, zero warnings) |
| `pnpm test` | pass — **178/178 across 30 files** (includes 6 new Future Pricing route tests) |
| `pnpm build` | pass — Vite 8 production build (CSS 37.46 kB gzip 8.32, JS 466.76 kB gzip 135.75) |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| `cargo test` | pass — **49/49** |
| `engine/.venv/bin/python -m pytest engine/tests` | pass — **69/69** |
| Pricing route assertions | zero `invoke`, zero `fetch`; no payment SDK/waitlist/checkout/email capture; disabled CTAs carry tooltip + accessible reason; Monthly/Yearly toggle is presentation-only |
| Visual caveat | Pricing copy/layout extracted from Figma mirrors `3:7345`/`3:7549`/`3:7753`/`3:7845` (canonical `3:380`/`3:472`/`3:564`/`3:656` were sparse). Human/image-capable pixel review and desktop QA remain pending. |

## Sprint 8 evidence (verified)

| Check | Result |
|---|---|
| `pytest engine/tests` | pass — **47/47** (protocol/schema, handshake, paths, policy, probe normalization, downloader lifecycle, main loop); CI matrix runs it on macOS and Windows |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| `cargo test` | pass — **41/41** (engine framing/timeouts/partial sweep, 7 URL policy, DB lifecycle, previous suites) |
| `pnpm format:check` | pass (Prettier 3) |
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, **zero warnings**; `engine/**` ignored so the venv cannot break lint) |
| `pnpm test` | pass — **159/159 across 26 files** (unchanged; Sprint 8 is backend) |
| `pnpm build` | pass — Vite 8 production build |
| Engine packaging | `./scripts/build-engine.sh` stages **30.6 MiB** one-folder build under `src-tauri/engine-dist/vydexio-engine` and passes a token-handshake smoke test |
| Packaged smoke test | probe → download → **969 201-byte** `Big Buck Bunny.mp4` → cancel → `shutdown` exit 0; no `.vydexio-*` or `.part` leftovers |
| Engine contract | `probe` returns the UI `AnalyzeResult` union; errors carry `{code,message,retryable,detail?}`; download/cancel/convert/thumbnail/shutdown allowlist |
| Downloads | explicit argv; per-job hidden staging; progress ≤4/s; fsync + `os.replace`; collision-free `unique_target`; process-group kill on cancel |
| Guards | Rust DNS-resolving SSRF guard + filename sanitizer; engine re-sanitizes and enforces containment under `outputDir`/`tempDir` |
| Orphan sweep | startup removes only `.vydexio-<jobId>` directories and legacy `.jobId.part` / `.jobId.converted.ext` files |
| Database | `waiting → active → completed/failed/canceled` helpers, `wire_code` for redacted errors, derived `downloaded_bytes` |
| New dependencies | Python `yt-dlp==2026.12.12`, `pytest==9.2.0`, `pyinstaller==6.22.3` (in `engine/requirements.lock`); Rust adds `serde_json` (already present) and no new JS runtime packages |
| Signing | None. Artifacts remain unsigned per ADR-011 |

## Environment — verified 2026-12-09

| Tool | Version | Source |
|---|---|---|
| Rust | `1.100.1` (2026-11-25) | rustup, `~/.cargo/bin` |
| cargo / rustup | `1.100.1` / `1.29.3` | rustup |
| Node | `24.23.0` (LTS) | fnm; pinned in `.node-version` |
| pnpm | `10.30.3` | pre-existing |
| Python | `3.12.16` | Homebrew `python@3.12` |
| FFmpeg / ffprobe | `9.1` (`GPL-3.0-or-later`) | Homebrew |
| macOS SDK | `26.2` | Command Line Tools |
| Signing tools | `codesign`, `notarytool`, `stapler`, `hdiutil` | system + CLT |
| Xcode | **not installed — not required** (ADR-011) | — |

Regenerate this table at any time with `scripts/setup-dev.sh`.

## Blockers

**None.** Sprint 1 gaps (no remote, no commit) are closed by this milestone's push.

| # | Remaining gap | Impact | Owner |
|---|---|---|---|
| 1 | Pixel-level Figma verification not done | Milestone 2/3 sign-off needs a human/image-capable pass | Design review |
| 2 | Disk free ~14 GiB; Rust `target/` is large | Local release builds may run out of space | Dev env — `cargo clean` between milestones |
| 3 | Windows still uses native decorations while the header draws the designed cluster | Duplicate caption buttons until the S17 packaging pass | Sprint 17 |
| 4 | `Checkbox` and `Tooltip` are inferred (no Figma node) | Visual drift risk when a designed screen first uses them | Sprint 9 review |
| 5 | Overlay/menu keyboard behaviour is inferred (no prototype) | Interaction may differ from the intended design | Manual review |
| 6 | Overview 1280/1024 layouts not manually resized; no E2E harness yet | Two acceptance items remain pending; component tests cover behaviour | Sprint 15 hardening |
| 7 | `3:1334` shield is drawn at 28px but uses the shared 32px icon size | 4px visual difference on the workspace card | Design review |
| 8 | New Download 1280/1024 layout and keyboard-only pass not manually exercised | Save card is `w-full` below 1280; native controls implemented but unverified by hand | Sprint 15 hardening |
| 9 | Real FFmpeg outputs not manually verified per codec | Unit tests cover argv/failure paths, but valid audio and cover art need a fresh desktop run | Manual QA |
| 10 | macOS `.dmg` resource layout not yet built | `bundle.resources` is validated by `cargo` and exercised by Windows CI; the first macOS release bundle is Sprint 17 | Sprint 17 |

## Known limitations of the audit

- The audit model **cannot read images**. Screenshots from `get_design_context`/`get_screenshot` were not reviewed.
  The audit is structural + token-based. **Pixel verification is outstanding** and must be done by a human or an
  image-capable model before Milestone 2 sign-off.
- Exact prices/plan copy on `PAGE 06` were not extracted; specs require reading them verbatim from Figma.
- Motion values ("Typography and motion" section) were not extracted.
- `#29394A` is now the `--color-thumb` token (media preview fill, Sprint 5). `#2B2947` and `#33433D` still have no
  confirmed variable names and are unused.
- Sprint 6 deviations recorded in the page spec: the `3:1334` 28px shield uses the 32px icon step; recent rows use
  the two-action `RecentFileMenu`; empty recents reuses `EmptyState variant="inline"`; engine status is debug-ready /
  release-unavailable until Sprint 8.
- Sprint 7 deviations recorded in `docs/pages/02-new-download/ACCEPTANCE_CRITERIA.md`: engine-unavailable desktop
  analysis; collapsed format/quality sections; inferred audio targets; ready-state “Analyze another link”; readable
  output filename; Download-as-retry; `?job=` highlight deferred to Sprint 9.
- Sprint 14 pricing copy/layout was extracted from prototype mirrors `3:7345`/`3:7549`/`3:7753`/`3:7845` because the
  canonical frames `3:380`/`3:472`/`3:564`/`3:656` returned sparse shell content through `get_design_context`; human
  visual parity review is still required.
- Sprint 8 deviation: downloads stage in a hidden `.vydexio-<jobId>` directory instead of a `<jobId>.part` file because
  yt-dlp strips a trailing `.part` from its output template; `mediaKind` is advisory on the `download` wire schema;
  `engine/**` is excluded from ESLint (the Python venv ships a JS file).
- Sprint 9 deviations: empty queue uses shared `EmptyState` (no Figma frame) with CTA to New Download; queue row removal
  uses a per-row "Remove from queue" action for terminal rows plus `clear_queue` (contract `delete` scope not exposed as a
  separate bulk command); "Copy source link" / "Delete file" row-menu actions are not wired (no copy/delete command yet);
  progress events are coalesced in the renderer (200ms) and queue reconciliation is event-driven + invalidate on change.
  Manual desktop QA for restart-mid-download, 10-job event-storm final-state integrity, and non-resumable-server "Restart"
  labeling is still pending.

## Recent deviations (post-Sprint 16)

- Dedicated `/browser` sidebar page (first primary nav item, ADR-016) embeds YouTube via a Tauri child webview;
  Analyze hands the current URL to `/new-download?url=...`. Session-token ownership prevents StrictMode cleanup races.
  Fixed the desktop "Could not open the browser" failure caused by browser commands not following the `{ args }`
  single-argument IPC convention; commands now use typed args structs and `AppError`. Fixed the macOS child-webview
  vertical offset (WebKit title-bar inset) that overlaid the URL/control buttons. Removed the page intro so the
  browser frame uses the full page height, and fixed the address bar showing a background `RotateCookiesPage` iframe
  URL by emitting only main-frame URLs and filtering YouTube auth/cookie hosts. Analyze → New Download → Back now
  hides/resumes the native webview (`browser_resume`) instead of closing/reloading YouTube home. The navigation policy
  now allows `about:blank` iframe placeholders so YouTube no longer triggers WebKit navigation-policy backtraces.
  No Figma frame; live macOS QA passed for URL display, Analyze handoff, state preservation, and theme switching
  (scroll/resize sync and Windows placement still pending).
- Light/dark theme switch is now live: `ThemeProvider` applies persisted `Settings.theme` (`dark` | `light` | `system`,
  following `prefers-color-scheme`) to `document.documentElement.dataset.theme`; the header sun button and Settings
  Theme selector share `setTheme` (optimistic apply + rollback/toast on failure). Light tokens were read (read-only)
  from Figma frames `3:5331`, `3:9844`, `3:13044`; `Warning`, `Error` and `Thumb` have no light Figma variables and use
  documented derived values (`#A86400`, `#C03543`, `#DCE2EF`). See `docs/design/DESIGN_TOKENS.md`.
- Playlists / global in-app player (ADR-015) and Media Library action menu/delete button landed on `main`.

## Design gaps that must be resolved before affected milestones

| Gap | Blocks |
|---|---|
| ~~Empty queue state~~ (resolved by `EmptyState` deviation, Sprint 9) | M6 |
| Engine unavailable / offline / disk-full / duplicate states | M4–M6 (Overview engine branch implemented as a documented deviation) |
| Missing-file library state | M7 |
| ~~Light theme variables (or drop the toggle)~~ (resolved — light tokens read from `3:5331`/`3:9844`/`3:13044`; three derived values documented) | M1–M2 |
| Compact (1024) variants for Queue/History/Library | M6–M7 |
| Folder-error and reset-confirm states in Settings | M8 |

## Next task

1. **Sprint 14 manual QA.** Human pixel pass on Account `3:940` and Pricing mirrors/canonicals
   (`3:380`/`3:472`/`3:564`/`3:656`, mirrors `3:7345`/`3:7549`/`3:7753`/`3:7845`) and sidebar/profile → Account →
   Pricing → back in the running desktop app; record results in the Account/Pricing acceptance logs.
2. **Sprints 9–13 manual QA.** Verify queue recovery/events, history rows, library indexing, settings persistence,
   fresh downloads with audio, real per-codec FFmpeg output, tagged-audio cover art, and missing-FFmpeg behavior after a
   full app restart. Previously downloaded broken files cannot be repaired in place.
3. **Sprint 15 — Hardening.** Start the a11y/error/performance/audit sweep after QA evidence is recorded.
4. Run a human/image-capable pixel pass on Overview, New Download, Queue, History, Library, Settings, Account, and
   Pricing frames (Blockers #1).
5. Keep `cargo clean` in the routine loop: `target/` reaches 5–10 GB and the disk has ~14 GiB free.
