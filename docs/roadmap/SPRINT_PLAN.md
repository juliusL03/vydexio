# Vydexio — Sprint-by-Sprint Implementation Plan

**Status:** confirmed — capacity 25–30 focused hours/week, 1-week sprints (18 sprints ≈ 18 weeks)
**Location:** `docs/roadmap/SPRINT_PLAN.md`
**Projected:** v1.0-rc1 ≈ week of 2027-04-05; mid-April 2027 with the holiday buffer
**Scope:** Milestones 0–11 from `docs/roadmap/IMPLEMENTATION_ROADMAP.md`, sliced into shippable increments
**Related:** `docs/DECISIONS.md`, `docs/PROJECT_STATUS.md`, `docs/design/SCREEN_INVENTORY.md`

---

## 1. Assumptions

| Assumption | Value | If different |
|---|---|---|
| Team | 1 developer (+ occasional review) | add a parallel track per person |
| Sprint length | 1 week | part-time (<15 h/wk) → double every sprint to 2 weeks |
| Focused hours/sprint | 25–30 | below 15 h/wk: expect ~34 weeks, not 18 |
| Design availability | read-only Figma, no designer in-loop | missing states become sprint blockers |
| Test discipline | tests written in the same sprint as the code | retro-fitting doubles the hardening sprint |
| Distribution | personal use, unsigned installers (ADR-011) | sharing the app forces ADR-009/011 to be superseded |
| Windows build host | GitHub Actions `windows-latest` (ADR-012) | a local VM needs ~50–70 GB, unavailable here |

**Rule:** a sprint that ends with "mostly done" is a failed sprint. Unfinished work goes back to the backlog,
it does not roll forward invisible.

---

## 1a. Calendar projection

Starting week of 2026-12-07, one sprint per week (Sprint 0 is 2–3 days, not a full week):

| Window | Sprints | Outcome |
|---|---|---|
| Dec 2026 | S0–S2 | toolchain green, navigable shell |
| Jan 2027 | S3–S7 | components, Overview, New Download UX |
| Feb 2027 | S8–S9 | **real downloads work** (first personally useful build) |
| Mar 2027 | S10–S13 | history, library, settings, conversion |
| Apr 2027 | S14–S17 | account/pricing, hardening, installable macOS `.dmg` + Windows `.exe` |

The Dec 21 – Jan 1 holiday period will realistically cost one sprint. Treat **mid-April 2027** as the honest
target and **early April** as the arithmetic one.

---

## 2. Cadence and ceremonies

| Ceremony | When | Output |
|---|---|---|
| Sprint planning | day 1, 30 min | sprint goal, task list from this file, no new scope |
| Figma inspection | start of any UI sprint | only the frames listed for that sprint |
| Mid-sprint check | day 3, 10 min | re-scope if the goal is at risk (cut scope, never quality gates) |
| Demo | last day | runnable build + the sprint's acceptance evidence |
| Doc update | last day | `PROJECT_STATUS.md`, `CHANGELOG.md`, affected page spec checkboxes |
| Retro | last day, 10 min | one process change, recorded in `PROJECT_STATUS.md` |

**Every sprint's definition of done:** compiles · tests pass · no console errors · docs updated ·
acceptance evidence recorded · no `TODO` without a ticket.

---

## 3. Sprint map (18 sprints ≈ 18 weeks at full focus)

| Sprint | Goal | Milestone | Ships |
|---|---|---|---|
| 0 | Environment + decisions | M0 | green toolchain |
| 1 | Tauri + React foundation, tokens | M1 | app window |
| 2 | App shell + navigation | M1 | navigable shell |
| 3 | UI primitives | M2 | buttons/inputs/badges |
| 4 | Overlays and feedback | M2 | dialogs/toasts/menus |
| 5 | Data-display components | M2 | cards/rows/tables |
| 6 | Overview page | M3 | first real screen |
| 7 | New Download UI (fixtures) | M4 | full analysis UX |
| 8 | Python engine v1 | M5 | real downloads |
| 9 | Queue + persistence | M6 | multi-download control |
| 10 | History | M7 | audit trail |
| 11 | Library | M7 | local media browsing |
| 12 | Settings | M8 | persisted preferences |
| 13 | FFmpeg + audio conversion | M9 | conversion + thumbnails |
| 14 | Account + Pricing (static) | M10 | honest commercial surface |
| 15 | Hardening (a11y, perf, errors) | — | release-grade quality |
| 16 | macOS packaging | M11 | signed DMG |
| 17 | Windows + updater + RC | M11 | signed MSI, v1.0-rc1 |

---

## 4. Detailed sprints

### Sprint 0 — Environment and decisions (2–3 days) — **CLOSED 2026-12-09**

**Goal:** nothing can be built until this is true.

- [x] `rustup` + stable toolchain — `rustc 1.100.1` (2026-11-25)
- [x] Node 24 LTS via `fnm` — `v24.23.0`, pinned per project in `.node-version`
- [x] Python 3.12 installed alongside 3.14 — `Python 3.12.16`
- [x] FFmpeg installed for dev — `ffmpeg 9.1`, Homebrew build, `GPL-3.0-or-later` (see ADR-009)
- [x] **ADR-009 decided** — GPL acceptable because no build is distributed
- [x] **ADR-011 / ADR-012 recorded** — unsigned artifacts; Windows built in CI
- [ ] Approve Milestone 1 *(the only open item — a product decision, not an install)*

**Not required — full Xcode.** Command Line Tools already provide the macOS SDK (`MacOSX.sdk`, 26.2), `codesign`,
`notarytool`, `stapler`, and `hdiutil`. Building, packaging, and even signing work without it. Installing Xcode
would have cost 15–40 GB against 24 GiB free.

**Exit:** `scripts/setup-dev.sh` reports all green. ✅
**Risk (residual):** Rust `target/` grows to 5–10 GB on a 24 GiB-free disk — run `cargo clean` between milestones and
keep release builds in CI.

---

### Sprint 1 — Foundation (M1) — **CLOSED 2026-12-09**

**Goal:** a window that renders our tokens and nothing else.

- [x] Scaffold Tauri 2 + React 19 + TS 6 (strict) + **Vite 8** — the current Tauri template; the plan's "Vite 7" was
  one major behind and pinning it would have been gratuitous
- [x] Tailwind v4 via `@tailwindcss/vite`; `src/styles/tokens.css` from `DESIGN_TOKENS.md`
- [x] Vitest 5 + RTL + `src/test/setup.ts`; ESLint 10 + Prettier 3
- [x] Path alias `@/*`; folder skeleton per `PROJECT_STRUCTURE.md`
- [x] Tauri config: 1440×960 default, min 1024×768, CSP `default-src 'self'`
- [x] Capabilities file: core + dialog + store + opener only (no shell)
- [x] `AppShell` static two-column grid at 224/72/32
- [x] Initial commit; pushed to a **private GitHub repo** (prerequisite for Windows CI, ADR-012)
- [x] CI skeleton: typecheck, lint, test, build, `cargo fmt`, `cargo clippy` on `macos-latest`

**Exit:** `pnpm tauri dev` opens a correctly proportioned empty shell; tokens render; `pnpm test` passes; no
capability drift. ✅ — window measured at 1440×960 logical (2880×1920 physical at 2× scale); 4/4 tests pass.

**Recorded deviations:** `HashRouter` (the production custom protocol has no history fallback); CSP keeps
`ipc:`/`asset:`/`data:` origins because Tauri's IPC and asset protocols require them; app icons and the sidebar
mark are templates, replaced when brand assets land.

---

### Sprint 2 — App shell and navigation (M1) — **CLOSED 2026-12-10**

**Goal:** the shell is feature-complete and keyboard-correct.

- [x] `Sidebar`: wordmark (19px/700 + 30×30 Figma mark), WORKSPACE overline, 5 nav + divider + Settings/Account & License
- [x] `NavItem` 192×44, measured active = `Selection` bg + `Text` label (icon stays `Secondary`); roving tabindex per group
- [x] `StorageSummary` (192×103) and `ProfileGuest` (192×56) pinned to the bottom
- [x] `WindowHeader`: 14px/600 title, activity indicator, theme/bell/account 32×32, platform window controls
- [x] `LocalStatusBar`; `PageContainer` (1216×888, responsive 32/24/16 inset, scroll)
- [x] Router: 8 routes with placeholder bodies; active nav sync; Figma nav labels ("History", "Account & License")
- [x] Responsive: 1440 / 1280 / 1024 rules from `DESIGN_SYSTEM.md §8`

**Exit:** ✅ every route reachable; keyboard traversal works (arrows, Home/End, Space); no horizontal scroll at 1024
by construction (`minmax(0,1fr)` + truncating title); 9/9 tests including the shell snapshot.
**Evidence:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (9/9), `pnpm build`, `cargo fmt --check`,
`cargo clippy -D warnings`.
**Recorded deviations:** active nav keeps the measured `Secondary` icon instead of the catalog's inferred primary icon;
macOS uses native traffic lights and draws no duplicate header cluster (ADR-013); the theme toggle and notification
button are disabled with explicit labels until light tokens and notifications exist; active-download count and engine
copy are presentational placeholders until `app_bootstrap` (Sprint 6).
**Risk:** window controls differ per OS — resolved by ADR-013 (macOS native, Windows/Linux cluster).

---

### Sprint 3 — UI primitives (M2) — **CLOSED 2026-12-11**

**Goal:** the atoms every screen needs.

- [x] `Icon` with all 28 Figma exports (28 total; catalog updated from the original "20 + 8" wording)
- [x] `Button` 3 action variants (Primary/Secondary/Danger) + Hover/Disabled as CSS/native states + `loading`
- [x] `Input` 3 states (Default/Focused/Error) with leading icon + trailing slot
- [x] `Badge` 6 statuses, documented mapping to `DownloadStatus`
- [x] `Switch`, `Select`, `Checkbox`, `Tooltip`, `ProgressBar`
- [x] `/dev/components` gallery (dev-only) rendering every variant

**Exit:** ✅ palette/typography are driven only by `tokens.css` (no raw hex in components, no inline styles); every
component has state tests; the gallery is rendered in dev and statically excluded from the production bundle.
**Evidence:** `pnpm typecheck`, `pnpm lint`, `pnpm test` — **48/48 across 11 files**, `pnpm build` (CSS 26.17 kB,
JS 300.50 kB, gallery copy absent from `dist`), `cargo fmt --check`, `cargo clippy --all-targets -D warnings`.
**Recorded deviations:**
- Button ships **three** action variants. Figma's Primary/Hover/Secondary/Danger/Disabled are two states plus three
  actions; Hover/Disabled are implemented with CSS and the native `disabled` attribute rather than variant props.
- No `size` prop, no `class-variance-authority` dependency — a local `cx()` helper and typed variant records suffice.
- Badge uses `min-w-28` (112px floor) instead of a hard 112px, so longer localized labels do not clip.
- `Checkbox` and `Tooltip` have **no Figma node**; both are marked inferred in `COMPONENT_CATALOG.md` and use native
  semantics + token colours.
- Select's exported chevron points right; it is rotated 90° so it points down, since that is the affordance a dropdown
  needs.
- `ProgressBar` uses native `<progress>` and `@layer components` rules in `global.css` because the CSP
  (`style-src 'self'`) forbids the inline width styles the generated React would use.
- Switch is rebuilt natively (36×20, 14px thumb, 3px inset, 16px travel) rather than embedding the exported SVGs, so it
  can animate and expose `role="switch"`. The toggle SVGs were downloaded, then deleted.
**Risk:** the focus-ring spec was inferred — resolved by using the measured Input border-only focus and the existing
global 2px `Primary` outline for other controls. Pixel-level verification still needs a human/image-capable pass.

---

### Sprint 4 — Overlays and feedback (M2) — **CLOSED 2026-12-12**

**Goal:** blocking decisions and transient feedback behave correctly.

- [x] `Dialog` primitive: focus trap, restore, `Esc`, scrim per design
- [x] 8 designed dialogs with verbatim copy from their frames (`3:4907` … `3:5031`; see deviation 1)
- [x] `Toast` system: queue, max 3, 4 s, dismiss, `aria-live`
- [x] `FileActionsMenu` (280×234), `DateSortMenu` (280×380), `QueueActionsMenu` (264×268)
- [x] `EmptyState` component (used by 3 screens later)
- [x] Destructive-action focus defaults to the safe choice

**Exit:** ✅ every dialog opens/closes via keyboard; destructive confirm never defaults to the destructive button.
**Evidence:** `pnpm typecheck`, `pnpm lint` (zero warnings), `pnpm test` — **78/78 across 16 files**, `pnpm build`
(gallery copy absent from `dist`), `cargo fmt --check`, `cargo clippy --all-targets -D warnings`.
**Recorded deviations:**
- The sprint brief says **9 dialogs**, but `PAGE 04` contains **8** dialog frames (`3:4907`, `3:4924`, `3:4941`,
  `3:4963`, `3:4980`, `3:4997`, `3:5014`, `3:5031`). The design-system board `3:242` contributes the Information
  (`3:232`) and Destructive (`3:237`) types, not additional real dialogs. All eight are implemented. Recheck the
  inventory if a ninth frame appears.
- `Dialog` portals to `document.body`, traps Tab/Shift+Tab, closes on Escape/scrim/close button, restores focus to the
  opener, and locks page scroll with `body.vy-modal-open`. No prototype existed, so focus order is inferred.
- Destructive dialogs (`3:4907`, `3:4924`) focus the safe action (`Keep downloading` / `Keep file`); all others focus
  the panel. This is enforced with `initialFocusRef` and covered by tests.
- `Toast` placement (bottom-right), the 4 s timer, the three-toast cap, and the polite live region are inferred — the
  Figma board only specifies the card styling.
- Menus open from their trigger and support ArrowUp/Down, Home/End, Escape/Tab and outside-pointer close with focus
  restored to the trigger. `DateSortMenu` exposes its 7 options as a typed `onSelect` value; the menus are visually
  composed from the 40px file-menu rows and the 36px date/queue rows.
- `EmptyState` uses the measured 12px radius, `px-6 py-36`, 40px icon, 24px/600 title and optional 176×40 action.
- New tokens: `--text-dialog-title` 22px, `--text-empty-title` 24px, `--radius-dialog` 16px; `Icon` gained 32px and
  40px sizes.
**Risk:** no interactive prototype exists for overlays or menus — keyboard behaviour is reasoned from the design and
recorded above; pixel-level verification still needs a human/image-capable pass.

---

### Sprint 5 — Data display (M2) — **CLOSED 2026-12-12**

**Goal:** one primitive per shape, no page-local variants.

- [x] `MediaThumb` (`fill`/16:9/1:1, placeholder glyphs, duration chip, missing overlay)
- [x] `MediaRow` (slot-driven) + `MediaCard`
- [x] `Table` (sticky header, sortable columns, cursor-paging footer slot)
- [x] `StatCard`; `ViewToggle` (grid/list)
- [x] `Skeleton` for table/grid loading

**Exit:** ✅ the gallery renders a History row (inside `Table`), a Library card and a compact list row from
`MediaRow`/`MediaCard`/`MediaThumb`.
**Demo:** `#/dev/components` shows `3:3015`-equivalent table and `3:3369`-equivalent grid side by side.
**Evidence:** `pnpm typecheck`, `pnpm lint` (zero warnings), `pnpm test` — **106/106 across 23 files**, `pnpm build`
(gallery copy absent from `dist`), `cargo fmt --check`, `cargo clippy --all-targets -D warnings`.
**Recorded deviations:**
- The page specs say 16:9 thumbs with a 12px radius, 56px History rows and a 64×36 row thumb. The frames measure a
  **wide** card preview (344.67×132), an **8px** thumb radius, **80px** History rows and a **64×44** row thumb. Figma
  wins; `MediaThumb` also exposes `video` (16:9) and `square` (1:1) ratios for later grids.
- `MediaThumb` placeholders use the exported `play`/`music`/`file` glyphs until cached artwork exists. The duration
  chip and missing warning overlay are inferred; `#29394A` is now the `--color-thumb` token.
- `Table` uses ARIA table semantics (`table`/`columnheader`/`row`/`cell`) instead of native `<table>` so the same
  `MediaRow` serves History, Library list and Overview recents. The History acceptance criteria allow equivalent grid
  roles. Sorting is presentational: the caller owns the data order and receives `{ key, direction }`.
- The sticky header is `sticky top-0` and relies on the page scroll container (the table itself is `overflow-clip`,
  not an inner scroller), so the whole screen keeps one scrollbar.
- `MediaCard` reveals its menu on hover/focus per the page spec; the static frame draws it always. `ViewToggle`'s
  selected state, the compact 44px row spacing and `Skeleton` are inferred — no frame draws them.
- `StatCard` tone colours the value and icon; the Figma icons are all `Secondary`. The 30px value reuses `--text-h1`.
**Risk:** the data primitives are only exercised by the gallery until Sprint 6; the first real screen may expose
slot-shape gaps. Resolve them by extending the primitive, not by forking it per page.

---

### Sprint 6 — Overview (M3) — **CLOSED 2026-12-13**

**Goal:** first real screen, backed by a bootstrap command.

- [x] `app_bootstrap` command returning settings, entitlement, queue, storage, engine status, firstRun
- [x] `QuickDownloadCard` → hands URL to `/new-download` (no inline analysis)
- [x] Stats from one aggregate query; recent list via `list_library(limit 6)`
- [x] First-run variant per `3:4293`
- [x] Engine-unavailable handling (status bar + disabled paste) — documented deviation, no design exists

**Exit:** `docs/pages/01-overview/ACCEPTANCE_CRITERIA.md` checked except two visual/E2E items recorded as pending
(1280/1024 manual resize and E2E harness); component tests cover the behaviour.
**Evidence:** `pnpm test` 123/123 across 24 files; `cargo test` 10/10; lint/clippy zero warnings; production build
green. Rust owns the schema and four commands (`app_bootstrap`, `list_library`, `open_file`, `reveal_in_folder`).
**Deviation:** debug builds report `engine: "ready"`, release builds `"unavailable"` until Sprint 8; recent rows use
`RecentFileMenu`; the 28px shield uses the shared 32px icon; screenshot review still needs a human.
**Risk (residual):** first-run detection — defined as history=0 AND library=0, tested in both directions.

---

### Sprint 7 — New Download UI (M4) — **CLOSED 2026-12-13**

**Goal:** the whole analysis UX, wired to fixtures. No network.

- [x] `UrlAnalyzer` + paste + cancel
- [x] Six states: idle, analyzing, ready-video, ready-audio, unsupported, unavailable, restricted (+ network error)
- [x] `SourceSummary`, `VideoFormatList`, `AudioConversionList`, `FormatPicker`, save footer (`SaveToDevice`)
- [x] Fixture service returning each state deterministically (`?analyze=…`, optional `?analyzeDelay=ms`)
- [x] `start_download` creates a `waiting` row (engine not required yet)

**Exit:** every designed state reachable and screenshot-comparable; double-click Start creates one job. Screenshot
comparison itself is pending a human/image-capable pass (recorded in the page spec).
**Evidence:** `pnpm test` 159/159 across 26 files (36 new: 22 reducer, 14 route); `cargo test` 19/19; lint/clippy zero
warnings; production build green. Rust adds `url_policy.rs`, `analyze_url`, `start_download`, `list_queue`,
`choose_download_folder` and `db::insert_download`/`list_queue`.
**Deviation:** desktop `analyze_url` returns `E_ENGINE_UNAVAILABLE` until Sprint 8 (fixtures drive the UI in browser
and tests); format/quality sections collapsed into one radio list; audio targets inferred from the contract; ready adds
“Analyze another link”; `?job=` queue highlight deferred to Sprint 9.
**Risk (residual):** format label density at 1024 — manual resize pass still pending.

---

### Sprint 8 — Python engine v1 (M5) — **CLOSED 2026-12-14**

**Goal:** a real file lands on disk.

- [x] `vydexio_engine` package: NDJSON loop, handshake token, stderr logging
- [x] `probe` via yt-dlp; normalize formats/audio targets; refusal classification
- [x] `download` with explicit argv, hidden staging directory, progress notifications, atomic rename
- [x] `cancel` killing the process group; staging cleanup
- [x] Rust `engine/process.rs`: spawn, 5 s handshake timeout, restart, orphan cleanup
- [x] SSRF guard + filename sanitizer + path containment
- [x] PyInstaller one-folder spec; per-arch build script
- [x] **Windows CI job** builds the engine and a `.exe` (ADR-012) — prove the sidecar packages for Windows now, not at release

**Exit:** verified with the packaged binary against a direct MP4 (probe → download → 969 201-byte file → cancel → clean
shutdown 0, no `.vydexio-*` leftovers); DRM/auth/geo/paywall text maps to typed refusal codes in `policy.py` tests;
`pytest` green.
**Evidence:** `pytest engine/tests` **47/47** (macOS + Windows CI matrix); `cargo test` **41/41**; JS
`pnpm test` **159/159**; `pnpm build` green; lint/clippy zero warnings; `scripts/build-engine.sh` stages a 30.6 MiB
one-folder build and passes a handshake smoke test; Windows CI builds the sidecar then the NSIS installer.
**Deviation:** the contract's `<jobId>.part` file became a hidden `.vydexio-<jobId>` staging directory — yt-dlp's HTTP
downloader strips a trailing `.part` from the output template (`undo_temp_name`) even with `--no-part`, which made the
finalize step look for a file that did not exist. The directory keeps the same-filesystem atomic rename, supports
`%(ext)s`, and gives future merging a place to write. `mediaKind` was added as an advisory `download` param. A committed
`src-tauri/engine-dist/.gitkeep` keeps Tauri's `bundle.resources` path valid so `cargo` gates work before the engine is
built.
**Risk (residual):** conversion failure deletes the staged source (Sprint 9/10 should keep it); video-only formats are
not merged with audio yet, so the UI warns “No audio” instead of producing a muxed file; extractor churn is contained by
the exact `yt-dlp==2026.12.12` pin recorded in `engine/requirements.lock` and `CHANGELOG.md`.

---

### Sprint 9 — Queue (M6) — **CODE COMPLETE 2026-12-15 (manual QA pending)**

**Goal:** multiple downloads under control, surviving restart.

- [x] Job state machine + transition guards in Rust
- [x] Semaphore concurrency (1–4), FIFO ordering, persisted queue
- [x] Pause/resume with `isResumable` awareness; cancel with confirm; retry
- [x] Event coalescing (≤4/s/job) → TanStack Query patching
- [x] Clear completed; filters; pause all/resume all
- [x] Startup reconciliation: `active`/`pausing` → `interrupted`
- [x] Empty queue state (design gap — implement with `EmptyState`, log deviation)

**Notes:** pause is a stop-and-keep-staging engine operation (`.vydexio-<jobId>` preserved); resume uses the engine
`download` method with `resume:true` when resumable, otherwise restart (progress/attempt reset). Startup partial cleanup
preserves work dirs for paused/interrupted jobs. Added `remove_download` for terminal-row removal (contract updated).
Bulk start/pause is client-orchestrated.

**Exit (code):** queue control/state machine/scheduler/events implemented; gates green. **Pending manual QA:** restart
mid-download recovers; 10-job event storm loses no final state; non-`Accept-Ranges` source shows "Restart", not "Resume".
**Risk:** resume honesty — test against a server without `Accept-Ranges` and show "Restart", not "Resume".

---

### Sprint 10 — History (M7) — **CODE COMPLETE 2026-12-15 (manual QA pending)**

**Goal:** durable, searchable record.

- [x] `history` table writes on completion/failure/cancel/restriction
- [x] Cursor pagination + `LIKE` escaping + sort (newest/oldest/largest)
- [x] Search, kind filter, outcome filter; `never` vs `no-matches` states
- [x] Remove entry / clear history (files untouched, copy says so)
- [x] Footer count + Load more

**Notes:** search matches title, source site, and file path (includes file name) via SQL `LIKE ... ESCAPE '\\'`.
History rows are idempotent per job/outcome (`h:{jobId}:{outcome}`); restriction rows are recorded when analyze
returns a restricted result. Remove/clear deletes only history rows.

**Exit (code):** history commands/UI wired; DB test covers escaping/filter/sort/cursor/remove/clear; gates green.
**Pending manual QA:** 1,000-row dataset pages without duplicates in the real app; real engine outcomes appear as rows;
open/reveal behave correctly for real/missing files.
**Risk:** search semantics — decided (title + site + file path/name).

---

### Sprint 11 — Library (M7) — **IN PROGRESS (code core landed)**

**Goal:** index real local files honestly.

- [x] `library_items` indexing on completion + startup refresh (marks missing / imports completed downloads)
- [x] Grid/list, search, kind filter, sort (newest/oldest/largest/name), persisted view
- [x] Missing-file detection (`missing_at`) with disabled actions + "Remove from library"
- [x] Trash-based delete with confirm; reveal; open; preview overlay (video/audio/image)
- [x] Footer stats (count, bytes)

**Notes:** refresh indexes completed downloads from DB and marks missing files on startup/refresh; it does not yet scan the download folder for unrelated media files. Delete moves to OS trash via `trash` crate and removes the row only after success. Preview uses asset URLs; unsupported playback falls back to "Open in default app". Pagination via cursor "Load more".

**Exit (code, partial):** library commands/UI wired; DB test covers indexing/refresh/missing/remove/stats/name sort; gates green. **Remaining:** manual QA on real files, folder display in footer, "Show in History"/keyboard shortcuts polish, folder scan for non-download files (if desired).

---

### Sprint 12 — Settings (M8) — **CODE COMPLETE (2026-12-19), manual QA pending**

**Goal:** preferences that actually persist.

- [x] `tauri-plugin-store` schema + validation + corrupted-store fallback (existing `settings.rs`; values normalized)
- [x] Processing: concurrency, default video/audio
- [x] Storage: folder picker + validation (writable probe), temp retention, clear temp (bytes freed)
- [x] Behavior toggles; About/Legal group + version/platform info
- [x] Dirty/save/reset model; `Cmd/Ctrl+S`; revert on server rejection (theme immediate exception)
- [x] Inline folder error + reset confirm + clear-temp confirm (undesigned states — implemented)

**Notes:** Rust adds `get_settings`, `update_settings({ patch })`, `clear_temp_files`, `get_app_info`; `settings:changed`
emitted on save/picker. Theme applies immediately (documented exception); all other controls apply on Save. Folder
changes validate existence/directory/writability before persisting; changing folder never moves files.

**Exit (code):** settings screen wired; unit tests for dirty/patch computation; gates green. **Pending manual QA:** restart persistence (concurrency 3 + save), unwritable/file/removed-volume folder cases, temp clear on real app, visual parity to `3:748`.
**Risk:** folder validation on removed volumes (macOS) / network drives (Windows).

---

### Sprint 13 — FFmpeg and processing (M9) — **CODE COMPLETE (2026-12-19), manual QA pending**

**Goal:** audio conversion and thumbnails, licencing-safe.

- [ ] Bundle pinned LGPL FFmpeg per target — **blocked by ADR-009:** private builds use the verified Homebrew GPL build;
  bundling requires a superseding ADR before distribution
- [x] License notices + provenance note ship in the bundle (`licenses/THIRD_PARTY_NOTICES.md`)
- [x] `convert`: M4A/MP3/Opus/FLAC with explicit argv; bitrate/codec mapping
- [x] `thumbnail`: frame extraction for video, cover art for audio
- [x] Conversion failure keeps the source; no orphan temp files
- [x] Audio target notes surfaced (lossy→lossy) — already implemented and covered by `new-download.test.tsx`

**Notes:** `convert_audio()` and `thumbnail()` stage output in a hidden sibling file and atomically rename it; failures
remove the staged file. `thumbnail()` uses `-map 0:v:0`, so it reads a video frame or embedded audio cover art.
`DownloadManager.convert()` now returns `{ accepted: true }` to match the integration contract.
**Exit (code):** codec/argv/atomic-output tests pass; missing FFmpeg maps to `E_FFMPEG`; notices ship.
**Pending manual QA:** real FFmpeg output per codec, cover art on a tagged audio file, missing-FFmpeg path in the app.
**Risk:** LGPL codec limits — no GPL-only video encoder is used; the conversion matrix is LGPL-compatible.

---

### Sprint 14 — Account and Pricing (M10) — half sprint — **CODE COMPLETE (2026-12-19), human review pending**

**Goal:** honest commercial surface, zero payment.

- [x] `get_entitlement` local static value
- [x] Account page rows; disabled actions with reasons; assurance block
- [x] Pricing page with **verbatim** Figma copy; period toggle; disabled CTAs
- [x] Zero-invoke/zero-fetch assertions on the Pricing route

**Notes:** Account uses only `get_entitlement` and `get_app_info`; bundled legal notices are imported at build time
so no third runtime IPC call is needed. Local entitlement is `{ free, local, 4, audioConversion, no bulk }`. Pricing is
static presentation data (`pricing-model.ts`) with no IPC/backend/network import; four Figma cards (Free, Pro Monthly,
Pro Yearly, Lifetime) use verbatim mirror copy (`3:7345`/`3:7549`/`3:7753`/`3:7845`) because canonical
`3:380`/`3:472`/`3:564`/`3:656` return sparse shell content. Purchase CTAs and the billing row are disabled
(`tabIndex={-1}`, tooltip + `aria-label`) with the documented "not available yet" reason (ADR-010).
**Exit (code):** no price/date/discount invented, no payment SDK, no waitlist/checkout, "planned / coming soon" visible
above the fold, and route tests assert zero `invoke`/zero `fetch`. **Pending:** human pixel review of `3:940` and
`3:7345`/`3:7549`/`3:7845`, and desktop Account → Pricing → back QA.

---

### Sprint 15 — Hardening

**Goal:** the app stops embarrassing you.

- [ ] a11y pass: focus order, names, `aria-live`, contrast check against `#11141C`
- [ ] Error-state sweep: engine unavailable, disk full, offline, unwritable folder
- [ ] Performance: grid at 500 items, queue at 10 jobs, cold start < 1.5 s
- [ ] `cargo clippy`, `cargo audit`, `pnpm audit`, `pip-audit` clean
- [ ] Crash/restart rehearsal; log redaction review
- [ ] Fill every acceptance-criteria verification log

**Exit:** no known P1 defects; refusal matrix verified end to end.
**Risk:** this sprint is the one people cut. Cutting it means shipping defects to testers.

---

### Sprint 16 — macOS packaging (M11)

**No full Xcode, no certificate.** Command Line Tools supply the SDK, `codesign`, `notarytool`, `stapler`, and
`hdiutil`. Builds are unsigned and stay on the author's machine (ADR-011).

- [ ] `cargo tauri build --bundles dmg` for `aarch64-apple-darwin`
- [ ] Sidecar + FFmpeg embedded per triple; verify `externalBin` resolution
- [ ] DMG layout + app icon + license notices (`licenses/` in the bundle)
- [ ] Install from the DMG as a second macOS user and run a direct MP4 end to end
- [ ] Record in `CHANGELOG.md` that the build is unsigned, and why

**Exit:** the `.dmg` installs and runs locally with no Gatekeeper block or signing step.
**Risk:** opened on a *different* Mac, an unsigned build warns once (right-click → Open). Accepted for personal use.

---

### Sprint 17 — Windows installer and RC (M11)

**Constraint:** Tauri cannot cross-compile to Windows from macOS. The `.exe` is built on a real Windows host —
GitHub Actions `windows-latest` (ADR-012). No VM, no local disk cost.

- [ ] GitHub Actions workflow: `windows-latest`, Node 24, Rust stable, Python 3.12
- [ ] PyInstaller sidecar for `x86_64-pc-windows-msvc`; FFmpeg for the same target bundled
- [ ] `pnpm tauri build --bundles nsis` → `Vydexio_<version>_x64-setup.exe`
- [ ] Upload the `.exe` as a workflow artifact; document the download step
- [ ] Sidecar path and `cmd` quoting audit on Windows
- [ ] Install the `.exe`, run a direct MP4 end to end; uninstall leaves user files intact
- [ ] `tauri-plugin-updater`: self-generated minisign keys, signed artifacts, N-1 → N test
- [ ] Tag `v1.0-rc1`; write the release checklist

**Exit:** an installable `.exe` downloads, installs, and runs on Windows; the update path is verified.
**Risk:** SmartScreen warns once on an unsigned `.exe` ("More info → Run anyway"). Expected under ADR-011.

---

## 5. Critical path and parallelisation

```
S0 → S1 → S2 → S3 → S4 → S5 → S6 → S7 → S8 → S9 → S10 → S11 → S12 → S13 → S15 → S16 → S17
                                   └────────────┴──────┴──────┘
                                   S14 can run any time after S4 (half sprint)
```

- **Longest lead time: S8** (engine + packaging). If a second person exists, start the engine spike in parallel with S5.
- **ADR-009 is decided in S0**, so S13 carries no licensing gate.
- **S17 depends on a Windows runner, not code.** GitHub Actions is set up at S8 and reused at S17 — no VM, no local disk.

---

## 6. Cut lines (if the schedule slips)

| Cut line | Ships | Trade-off |
|---|---|---|
| **MVP-S** (through S9) | direct MP4 download, queue, settings basics | no history, no library |
| **MVP-M** (through S12) | + history, library, full settings | no audio conversion, no pricing page |
| **MVP-L** (through S15) | + conversion, account/pricing, hardening | no installer |
| **Ship** (S17) | installable macOS `.dmg` + Windows `.exe` | unsigned (ADR-011) |

Recommended minimum for "real product": **MVP-M**. Audio conversion is the first feature to defer, not history.

---

## 7. Sprint risk register

| Risk | Likely sprint | Mitigation |
|---|---|---|
| Tailwind v4 + Tauri version coupling | S1 | pin versions; fall back to v3 only with an ADR |
| Missing designed states block a page | S6, S9, S11, S12 | implement a documented deviation with `EmptyState`; request design |
| yt-dlp extractor changes break probe | S8+ | pin version; keep `probe` fallback messaging |
| Sidecar packaging differs per OS | S8, S17 | build the engine per target in CI from S8 onward |
| Pause/resume honesty | S9 | test a non-range server explicitly |
| FFmpeg licensing | S13 | **decided** (ADR-009) — GPL is fine for private builds; revisit only if distributed |
| Windows cross-compilation | S17 | impossible from macOS — build on GitHub Actions (ADR-012), wired at S8 |
| Signing certificates | — | not needed: builds are unsigned and private (ADR-011) |
| Rust `target/` exceeds free disk | all | `cargo clean` between milestones; release builds in CI |
| Scope creep (accounts, sync, bulk) | all | non-goals in `PRODUCT_OVERVIEW.md` are binding |

---

## 8. Tracking integration

- `docs/PROJECT_STATUS.md`: current sprint, goal, burn-down note, blockers (updated last day of each sprint).
- `docs/CHANGELOG.md`: one entry per sprint.
- Page specs: checkboxes in `ACCEPTANCE_CRITERIA.md` get checked **with the verification method**.
- `docs/DECISIONS.md`: any deviation discovered mid-sprint becomes an ADR the same day.
