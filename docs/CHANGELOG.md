# Changelog

All notable documentation and code changes. Format based on Keep a Changelog.
Releases: `v0.1.0` (2026-12-20), `v0.2.0` (2026-12-25), `v0.2.1` (2026-12-26), `v0.2.2` (2026-12-26).

## [0.2.2] — 2026-12-26

### Fixed
- **Analyze no longer hangs forever on DNS resolution (Windows/network cases).** `url_policy::assert_public_resolution`
  now bounds DNS lookup with a 5s timeout and falls back to allowing the probe when resolution times out/fails, so
  yt-dlp reports the real network error instead of the UI staying stuck on “Analyzing…”.

### Changed
- **FFmpeg is bundled in release builds** (Windows + macOS) so audio conversion/remux works without a separate install.
  CI downloads FFmpeg and stages it into `src-tauri/engine-dist/` (packaged as `engine/ffmpeg(.exe)`), which the engine
  already discovers before PATH. Third-party notices and release notes updated.

## [0.2.1] — 2026-12-26

### Changed
- Settings → About & legal now shows the developer (Julius Legaspi) and GitHub link (`https://github.com/juliusL03`).
- README includes personal macOS install instructions (drag to Applications + Gatekeeper/quarantine workaround).

### Release
- Tag-driven `.github/workflows/release.yml` builds unsigned macOS `.dmg` (arm64) and Windows NSIS `.exe`
  (x64, GitHub Actions) and attaches both to the GitHub pre-release (ADR-011, ADR-012).

## [0.2.0] — 2026-12-25

### Release
- Tag-driven `.github/workflows/release.yml` builds the unsigned macOS `.dmg` (arm64) and Windows NSIS `.exe`
  (x64, GitHub Actions) and attaches both to the GitHub pre-release (ADR-011, ADR-012).
- Version bumped to `0.2.0` across `package.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`,
  and `src-tauri/tauri.conf.json`.
- Prettier formatting fixed in `src/routes/media-library/index.tsx` and `src/routes/playlists/index.tsx` so
  `pnpm format:check` passes in CI.

### Light/dark theme switch (2026-12-25)

#### Added
- `ThemeProvider` / `useTheme` (`src/providers/ThemeProvider.tsx`, `src/providers/theme-context.ts`) applies the
  persisted `Settings.theme` (`dark` | `light` | `system`) to `document.documentElement.dataset.theme`. `system`
  follows `prefers-color-scheme` live; explicit choices persist via `update_settings` with optimistic apply and
  rollback + toast on failure.
- Light semantic token overrides in `src/styles/tokens.css` (`:root[data-theme="light"]`) and `color-scheme: light`
  in `src/styles/global.css`, sourced read-only from Figma frames `3:5331`, `3:9844`, `3:13044`. `Warning`, `Error`
  and `Thumb` have no light Figma variables and use documented derived values (`#A86400`, `#C03543`, `#DCE2EF`).
- Tests: `src/providers/ThemeProvider.test.tsx`, `src/routes/settings/theme.test.tsx`.

#### Fixed
- Header sun button was disabled (`"Light theme (coming soon)"`) and the Settings Theme selector had no visual effect.
  Both now call the same `setTheme`, update the UI immediately, persist the preference, and stay in sync (including
  when another Settings field is dirty).

#### Changed
- `docs/design/DESIGN_TOKENS.md` (light palette + derived values), `docs/PROJECT_STATUS.md`.

#### Verification
- `pnpm typecheck`, `pnpm lint` (0 errors, 3 pre-existing `PlayerProvider` warnings), `pnpm test` (189/189; shell
  snapshot updated) pass.
- Live macOS desktop app: clicking the header sun toggle switched the rendered palette to the Figma light values
  (sidebar `#ECEEF5`, canvas `#F5F6FA`) and flipped the button to `"Switch to dark theme"`; changing Settings Theme
  Light → Dark flipped it back and persisted `"dark"`; selecting `System` followed live OS appearance changes
  (light → `"Switch to dark theme"`, dark → `"Switch to light theme"`) while persisting `"system"`.

### Dedicated Browser page (2026-12-24)

#### Added
- `/browser` route, first item in the primary sidebar above Overview (`src/routes/browser/`, `src/App.tsx`,
  `src/components/shell/navigation.ts`): full-height `BrowserPanel` with Back/Forward/Reload/Home, current-URL bar,
  and Analyze button that hands the URL to `/new-download?url=...` (existing analysis/validation flow).
- Tauri child-webview commands in `src-tauri/src/browser.rs`: `browser_open`, `browser_navigate`, `browser_back`,
  `browser_forward`, `browser_reload`, `browser_set_bounds`, `browser_close`, `browser_get_url`, plus
  `browser://navigated` URL events. Enabled Tauri's `unstable` feature for `Window::add_child` (ADR-016).
- `src/routes/browser/BrowserPanel.test.tsx` and `src/routes/browser/browser.test.tsx` for URL/Analyze handoff.

#### Fixed
- **Desktop "Could not open the browser" error:** `src/lib/ipc.ts` wraps every command payload under `{ args }`
  (the documented single-argument IPC contract), but `src-tauri/src/browser.rs` declared flat parameters on the
  `browser_*` commands. Tauri rejected every browser command before any webview code ran. All browser commands now
  take a single typed `args` struct and return `AppError` with user-safe messages plus redacted debug detail;
  Rust failures are also logged to stderr as `[browser] <step>: <detail>`.
- Generic "browser action failed" errors: each mount owns a session token so stale StrictMode cleanup cannot close
  the active child webview; controls are disabled until `browser_open` resolves; each action reports a specific
  error title plus the Rust error message. Reload now uses native `Webview::reload()`.
- Failed `browser_open` now calls `browser_close` for the mount's session to remove any partially created webview.
- **Browser frame overlaying the URL/control buttons on macOS:** WebKit insets the main DOM viewport below the
  title bar while its native WKWebView frame covers the full content view, so `Webview::bounds().position.y` is `0`
  and the child webview was placed ~32px too high. `resolve_bounds` now adds the difference between the native
  main-webview height and `window.innerHeight` (sent as `innerHeight` in browser bounds args), placing the child
  webview exactly below the toolbar.
- **Address bar always showed `https://accounts.youtube.com/RotateCookiesPage?...`:** wry's `on_navigation` fires for
  every frame, including YouTube's background cookie-rotation/auth iframes, and we emitted that request URL as the
  current page URL. `on_navigation` is now scheme-only; `on_page_load` and `browser_get_url` use `display_url` to filter
  `accounts.youtube.com` / `accounts.google.com`, and `BrowserPanel` ignores those events and polls `browser_get_url`
  (~1s) so SPA in-page navigation updates the bar too.
- **Returning from Analyze reset the browser to YouTube home:** unmounting `/browser` closed the child webview, so
  navigating back reopened `https://www.youtube.com`. Analyze now hides the native view via zero bounds and remembers
  the current URL/module mount; `browser_resume` re-shows the existing webview (transferring session-token ownership)
  without navigation/reload, with `browser_get_url` / last known URL as fallback if the webview is gone.
- **WebKit navigation-policy backtraces (`WebFramePolicyListenerProxy::ignore`):** the scheme-only `on_navigation`
  policy blocked YouTube's `about:blank` iframe navigations, causing WebKit to log a 31-frame backtrace on each
  cancellation. `is_allowed_navigation` now permits `about:blank` alongside `http`/`https` while still blocking
  `file`, `javascript`, `data`, and custom app schemes; blocked URLs are logged as `[browser] navigation blocked: ...`.

#### Changed
- Removed the Browser page heading/subtitle so the embedded browser frame gets the full page height.
- Removed the browser panel from Overview (restores the designed Overview layout); shell nav test/snapshot updated.
- `docs/DECISIONS.md` (ADR-016 revised), `docs/pages/10-browser/SPEC.md`, `docs/PROJECT_STATUS.md`. Main-app CSP
  unchanged; child webview gets no Tauri capabilities.

#### Verification
- `pnpm typecheck`, `pnpm lint` (0 errors), `pnpm test` (184/184, snapshot updated); `cargo fmt`,
  `cargo clippy --all-targets -- -D warnings`, `cargo test` (53/53, incl. browser args, URL filter and navigation
  policy tests) pass.
- macOS alignment verified against the running app's accessibility tree: child webview y matches the viewport top
  below the toolbar.
- Live macOS desktop QA: browsing YouTube and a watch URL shows the real main-frame URL; Analyze passes it to
  `/new-download?url=...`; returning to `/browser` resumes the same page (no home reload); `about:blank` policy fix
  eliminates the WebKit navigation-policy backtraces.
- Manual desktop QA pending: scroll/resize sync and Windows child-webview placement.

## [Unreleased] — Playlists / in-app player (2026-12-23)

### Added
- Playlists page (`/playlists`, `src/routes/playlists/index.tsx`): create/rename/delete local collections of kind
  `playlist | folder | jam` (jam = local session queue, non-social), add/remove library tracks, and play them in-app.
- In-app playback (no external app): single webview media element (`<video>` for video, hidden for audio) loading local
  library files via `convertFileSrc`; controls for shuffle, previous, play/pause, next, mute, volume, and seek/progress
  with elapsed/total time; auto-advance to next track on end.
- SQLite migration `0003_playlists.sql` (`playlists`, `playlist_items`) and Tauri commands:
  `list_playlists`, `create_playlist`, `rename_playlist`, `delete_playlist`, `list_playlist_items`,
  `add_to_playlist`, `remove_from_playlist`, `reorder_playlist_item` (Rust-owned, typed IPC).
- Page spec: `docs/pages/09-playlists/` (SPEC/STATES/DATA_MAPPING). ADR-015 records the spec-driven/no-Figma-frame
  deviation and the local meaning of "Jam".

### Changed
- Sidebar/nav includes `Playlists` after `Media Library` (`src/components/shell/navigation.ts`, `src/App.tsx`); shell
  nav-order test/snapshot updated.
- Icon set extended with local (non-Figma) player icons: `previous`, `next`, `shuffle`, `volume`, `volume-mute`.

### Verification
- `pnpm typecheck` pass; `pnpm test` pass (178/178, snapshot updated); `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, `cargo test` pass (50/50).
- Manual desktop QA pending (real in-app audio/video playback, seek, shuffle/prev/next, end-of-list, missing-file).

## [Unreleased] — Sprint 14 complete (2026-12-19)

### Added
- Account & License screen (`src/routes/account-license/`): local/free plan card, guest profile, device rows, disabled
  future Sign in / Activate rows with `Coming soon` badges and tooltip reasons, Pricing/Settings links, one-line
  diagnostics copy, in-app third-party notices, and the verbatim assurance line from `3:940`.
- `get_entitlement` Rust command, registered in `lib.rs`, returning the static local value
  `{ free, local, maxConcurrent: 4, audioConversion: true, bulkActions: false }` from `Entitlement::default()`.
- `account-model.ts` pure mapping for plan copy, truthful feature rows, OS display, and diagnostics formatting; unit
  and route tests for entitlement mapping, disabled actions, zero-fetch/zero-extra-IPCs, links, clipboard, and notices.
- Future Pricing screen (`src/routes/future-pricing/`): static plan cards (Free, Pro Monthly, Pro Yearly, Lifetime),
  Monthly/Yearly presentation toggle, comparison matrix, availability notice, disabled future billing row, and verbatim
  Figma mirror copy (`3:7345`/`3:7549`/`3:7753`/`3:7845`). No IPC, no fetch, no payment SDK, no waitlist, no checkout.
- `future-pricing.test.tsx`: zero-invoke/zero-fetch mount+toggle assertion, verbatim copy/no-price/date/email checks,
  disabled CTA semantics (`tabIndex={-1}`, tooltip + accessible reason), internal-link-only assertions, and Account →
  Pricing → toggle → back route flow.

### Changed
- Browser fixtures now expose `get_entitlement` and use the approved feature values in bootstrap.
- Account page spec accepts the bundled-notice dialog instead of a third `open_file` call: `open_file` stays media-only
  and the page-load IPC allowlist remains `get_entitlement` + `get_app_info`.
- Pricing page spec/acceptance log updated with code-verified results; visual parity remains pending.

### Notes
- Gates (2026-12-19): `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test` (178/178), `pnpm build`,
  `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (49/49),
  `engine/.venv/bin/python -m pytest engine/tests` (69/69) green.
- Formatting-only fixes were applied to 4 pre-existing route files (`media-library/index.tsx`,
  `new-download/VideoFormatList.tsx`, `settings/index.tsx`, `settings/settings-model.ts`) to clear `format:check`.
- Human pixel review is still pending for Account `3:940` and Pricing mirrors/canonicals
  (`3:380`/`3:472`/`3:564`/`3:656`, mirrors `3:7345`/`3:7549`/`3:7753`/`3:7845`). Desktop QA is still pending for
  Account → Pricing navigation and the Sprints 9–13 manual checks listed in `PROJECT_STATUS.md`.

## [Unreleased] — Sprint 15 hardening started (2026-12-19)

### Changed
- Rust engine stderr logging now redacts `http(s)` URLs to scheme+host before persisting to the engine log or printing
  in debug builds (`src-tauri/src/engine/process.rs`), aligning with the SECURITY.md log redaction rule.
- Python engine logging now applies the same scheme+host URL redaction filter for stderr logs (`engine/vydexio_engine/__main__.py`).
- Small a11y hardening: `ActivityIndicator` now exposes a polite live status (`role="status"`), and queue/history/library
  loading states are announced as statuses.

### Notes
- `pnpm audit --prod`: no known vulnerabilities. `cargo-audit` and `pip-audit` are not installed in this environment.
- `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (50/50) green; `engine/.venv/bin/python -m pytest engine/tests` (69/69) green.
- Contrast spot-check (tokens on `#11141C`): text/secondary/success/warning/error pass AA; `primary` on background is 4.48:1 (borderline for normal text) and white-on-primary filled buttons are 3.81:1 (fails AA normal) — design-token tradeoff recorded, no Figma token change made.

### Sprint 16 — macOS packaging (started 2026-12-19)

- Engine launcher resolves a bundled `ffmpeg` (resource/bin/exe dir, next to executable, or system PATH fallback) and
  passes it to the Python engine as `VYDEXIO_FFMPEG` (`src-tauri/src/engine/launch.rs`, `src-tauri/src/engine/process.rs`).
- Local packaging prep: Tauri app icons updated from generated Vydexio source (`src-tauri/icons/icon-source.png`);
  license notices already bundled (`licenses/THIRD_PARTY_NOTICES.md`).
- Builds remain **unsigned and private** (ADR-011): no Apple Developer Program, no notarization, no Xcode. DMG is for
  the author's machine only; another Mac shows an unsigned-app warning (right-click → Open). No signing/certificate steps
  added.
- FFmpeg bundling remains **private-only** under ADR-009 (Homebrew GPL build on this machine). Public distribution still
  requires superseding ADR-009 with a pinned LGPL FFmpeg build.

**Pending:** `cargo tauri build --bundles dmg` verification, DMG layout, install-as-second-macOS-user end-to-end QA,
and a portable per-target FFmpeg bundling strategy that does not break CI.

## [Unreleased] — Sprint 13 code complete (2026-12-19)

### Added
- `engine/vydexio_engine/convert.py`: shared explicit-argv FFmpeg runner for audio conversion and thumbnail
  extraction; staged sibling outputs with atomic rename and cleanup on every failure path.
- `thumbnail()` selects the first video stream (`-map 0:v:0`) so it extracts a frame from video or cover art from
  tagged audio; unsupported image formats and missing FFmpeg fail with typed errors.
- `src-tauri/licenses/THIRD_PARTY_NOTICES.md`, shipped via `tauri.conf.json`: FFmpeg 9.1 Homebrew GPL provenance,
  LGPL-compatible codec matrix, yt-dlp, and Python notices. No FFmpeg binary is bundled.
- Engine tests for codec/bitrate argv mapping, atomic output, failure cleanup, missing FFmpeg, timeout/launch errors,
  thumbnail frame/cover-art argv, and RPC dispatch/error mapping.

### Changed
- `DownloadManager.convert()` returns `{ accepted: true }` to match the integration contract; `thumbnail()` delegates
  to the shared helper and validates absolute input/output paths.
- `_finalize()` removes a staged conversion output on failure while keeping the downloaded source intact.
- Sprint plan, project status, `DATA_FLOW.md`, and `SECURITY.md` updated with Sprint 13 status and the ADR-009
  distribution blocker.

### Notes
- Gates: `engine/.venv/bin/python -m pytest engine/tests` (69/69), `pnpm typecheck`, `pnpm lint`, `pnpm test`
  (163/163), `pnpm build`, `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` (48/48).
- `./scripts/build-engine.sh` rebuilt and smoke-tested the staged engine used by `pnpm tauri dev`.
- Manual desktop QA pending: real output per codec, tagged-audio cover art, and missing-FFmpeg behavior.
- Distribution blocker: bundling a pinned LGPL FFmpeg remains blocked until ADR-009 is superseded.

## [Unreleased] — Sprint 12 code complete (2026-12-19)

### Added
- Settings screen (`src/routes/settings/index.tsx`, `settings-model.ts`): Processing/Storage/Behavior/About groups,
  concurrency + default quality/format selects, folder picker control, temp retention/clear, behavior toggles,
  theme immediate-apply exception, dirty/save/reset model with `Cmd/Ctrl+S`, inline folder error, reset/clear temp
  confirmations, and version/platform info.
- Rust settings commands: `get_settings`, `update_settings` (validated patch + `settings:changed` emit),
  `clear_temp_files` (app-managed cache only, reports freed bytes), `get_app_info`; registered in `lib.rs`.
- Models/IPC/fixtures: `SettingsPatch`, `UpdateSettingsArgs`, `AppInfo`, `ClearTempResult`; browser fixture handlers for
  new settings commands.
- Unit tests for patch/dirty computation (`settings-model.test.ts`).

### Changed
- `choose_download_folder` now emits `settings:changed` after persistence.
- `docs/architecture/INTEGRATION_CONTRACTS.md` already declared these settings commands; implementation now matches.

### Notes
- Gates: `pnpm typecheck`, `pnpm lint`, `pnpm test` (163/163), `pnpm build`, `cargo fmt --check`,
  `cargo clippy --all-targets -- -D warnings`, `cargo test` (48/48) green.
- Manual desktop QA pending: restart persistence, folder validation (unwritable/file/removed volume), real temp clear,
  visual parity to `3:748`.

## [Unreleased] — Sprint 11 code core (2026-12-18)

### Added
- Media Library screen (`src/routes/media-library/index.tsx`): grid/list views (persisted), debounced title search,
  kind filter, sort (newest/oldest/largest/name), cursor "Load more", refresh action, preview dialog (video/audio/image),
  delete-to-trash confirmation, missing-file state with "Remove from library", footer count + total size.
- Rust library commands: `library_refresh`, `library_stats`, `remove_library_item`, `delete_library_file`; registered in
  `lib.rs`. `delete_library_file` validates path under download root and moves file to OS trash (`trash` crate).
- DB library helpers: cursor pagination for name/largest sorts, `index_completed_download`, `refresh_library`,
  `get_library_item`, `remove_library_item`, `mark_library_missing`, `library_footer_stats`; DB test for index/refresh/
  missing/remove/stats/name sort.
- TS/IPC: `LibraryRefreshResult`/`LibraryFooterStats` types, `list_library` sort options extended, fixture handlers for
  library refresh/stats/remove/delete.

### Changed
- Completed download notifications now index into `library_items` and emit `library:changed` (`engine/notifications.rs`).
- `app_bootstrap` performs a best-effort library refresh on startup (marks missing files, imports completed downloads).

### Notes
- Gates: `pnpm typecheck`, `pnpm lint`, `pnpm test` (159/159), `cargo fmt --check`, `cargo clippy -D warnings`,
  `cargo test` (48/48) green.
- Manual desktop QA pending (real file open/reveal/trash, startup refresh, preview for local assets).
- Not yet implemented: download-folder scan for unrelated media files, "Show in History" action, keyboard shortcuts.

## [Unreleased] — Sprint 10 code complete (2026-12-15)

### Added
- Download History screen (`src/routes/download-history/index.tsx`): search (250ms debounce), kind/outcome filters,
  newest/oldest/largest sort, cursor-paged table rows, outcome badges, per-row actions (open/reveal/copy source/remove),
  footer count + load more, distinct never/no-matches empty states, and clear-history confirmation dialog stating files
  are not deleted.
- Rust history commands/models: `list_history`, `remove_history_entry`, `clear_history` (`commands.rs`, `lib.rs`,
  `models.rs` `HistoryEntry`/`ListHistoryArgs`).
- DB history helpers in `db.rs`: `insert_history_entry`, `record_history_for_download` (idempotent per job/outcome),
  `list_history` (cursor pagination, SQL `LIKE ... ESCAPE '\\'` search over title/source site/file path, kind/outcome
  filters, sort), `remove_history_entry`, `clear_history`, `record_restriction`; added DB test covering search escaping,
  filters, sort, cursor pagination, remove and clear.
- Browser fixtures/IPC routing for history commands (`src/lib/fixtures.ts`, `src/lib/ipc.ts`, `src/types/ipc.ts`).

### Changed
- Engine terminal notifications now record history rows for completed/failed/canceled jobs (`engine/notifications.rs`).
- `analyze_url` records a restricted history row when the engine returns a restricted analyze result (`commands.rs`).

### Notes
- Verified: `pnpm format:check`; `pnpm typecheck`; `pnpm lint` (zero warnings); `pnpm test` **159/159**;
  `pnpm build` green; `cargo fmt --check`; `cargo clippy --all-targets -- -D warnings`; `cargo test` **46/46**;
  `engine/.venv/bin/python -m pytest engine/tests` **47/47**.
- Manual desktop QA still pending: 1,000-row paging behavior in the real app, real rows after engine runs, and
  open/reveal behavior against real/missing files.

## [Unreleased] — Sprint 9 code complete (2026-12-15)

### Added
- Download Queue screen (`src/routes/download-queue/`): `index.tsx` (filters/counts, bulk start/pause/clear, live
  TanStack Query state, Tauri event wiring with 200ms progress coalescing, keyboard shortcuts, cancel confirm),
  `QueueRow.tsx` (status/progress/speed/ETA/meta, primary action, row menu), `queue-model.ts` (filter/sort/status/action
  helpers).
- Rust queue control commands: `pause_download`, `resume_download`, `retry_download`, `clear_queue`, `remove_download`;
  `start_download` now inserts a waiting row and schedules via FIFO/concurrency limit.
- Rust queue scheduler/helpers in `commands.rs`: `schedule_queue` (respects settings concurrency 1–4), `launch_job`
  (claim-before-start, resume heuristic), queue/job event emit helpers.
- DB queue lifecycle helpers in `db.rs`: `mark_download_pausing`, `mark_download_paused`, `reset_download_for_retry`,
  `clear_queue`, `reconcile_interrupted`, `count_active_downloads`, `list_waiting_downloads`, `queue_counts`,
  `get_download_output_name`; tests for reconcile/clear/retry/reset.
- Engine pause support: `pause` JSON-RPC method (`engine/vydexio_engine/protocol.py`, `__main__.py`), downloader
  `pause()`/`_stop()` keeps staging dir and emits `job.state {state:"paused", resumable:true}` (`downloader.py`).
- Frontend IPC/fixtures for queue actions: pause/resume/retry/cancel/clear/remove command routing and seeded queue
  fixtures for browser-mode QA.

### Changed
- Startup reconciliation marks orphaned `active/pausing/converting/canceling` rows as `interrupted` (`db::reconcile_interrupted`,
  wired in `lib.rs` setup).
- Engine notification handling (`engine/notifications.rs`) now emits `queue:changed` and schedules the next waiting job on
  completion/failure/cancel/interrupted/paused; next-start uses a resume heuristic (`resumable && progress>0 && no error`).
- `cleanup_partials` preserves `.vydexio-*` staging dirs (resumable paused/interrupted jobs) and only removes legacy
  partial files (`engine/process.rs`); test updated.
- `commands::cancel_download` handles non-engine states (waiting/paused/interrupted), cleans staging dir best-effort,
  emits updates, and schedules next.

### Notes
- Verified: `pnpm typecheck`; `pnpm lint` (zero warnings); `pnpm test` **159/159**; `pnpm build` green;
  `cargo fmt --check`; `cargo clippy --all-targets -- -D warnings`; `cargo test` **45/45**;
  `engine/.venv/bin/python -m pytest engine/tests` **47/47**.
- Deviation (design gap): no Figma empty-queue frame (`3:2434` shows populated rows). Queue uses shared `EmptyState`
  with "New download" CTA; documented in `PROJECT_STATUS.md`.
- Contract note: added `remove_download` command for per-row terminal-row removal (UI convenience). Bulk clear uses
  existing `clear_queue` scope (`completed`/`all_terminal`).
- Manual desktop QA still pending (required for Sprint 9 exit): real pause/resume/cancel/retry against engine, restart
  mid-download recovery, 10-job event-storm final-state integrity, and non-resumable source showing "Restart" (not "Resume").

## [Unreleased] — Sprint 8 closed (2026-12-14)

### Added
- Python engine package `engine/vydexio_engine/` (Python 3.12, no app imports):
  `__main__.py` NDJSON loop + method dispatch + prompt `shutdown` exit; `handshake.py` env token and protocol
  version; `protocol.py` allowlisted methods, strict param schemas, JSON-RPC error framing; `errors.py` typed
  engine errors; `policy.py` refusal classification (DRM/auth/geo/paywall, bot walls, network, disk) into stable
  `ErrorCode`s; `probe.py` yt-dlp `--dump-single-json` normalization into the UI `AnalyzeResult` union (formats
  best-first, audio targets, duration/thumbnail/site); `downloader.py` per-job child process, explicit argv,
  hidden `.vydexio-<jobId>` staging, progress notifications (capped), fsync + `os.replace`, process-group cancel,
  staging cleanup; `convert.py` FFmpeg audio targets (`m4a-256`, `mp3-320`, `opus-160`, `flac`); `paths.py`
  sanitization, containment, unique targets, work-dir/removal; `ytdlp.py` self re-exec `--yt-dlp` child;
  `__init__.py` versions.- `engine/tests/` — **47 tests** covering protocol/schemas, handshake, path safety, refusal text, probe
  normalization, downloader lifecycle (progress, completion, failure, cancel keep/delete), conversion argv and the
  main loop. CI runs them on macOS and Windows.
- Packaging: `engine/build/entrypoint.py`, `engine/build/pyinstaller.spec` (one-folder), `engine/build/build.py`
  (build + token-handshake smoke test), `scripts/build-engine.sh` (macOS staging + smoke). Output stages at
  `src-tauri/engine-dist/vydexio-engine` (~30.6 MiB).
- `engine/pyproject.toml` and `engine/requirements.lock`: `yt-dlp==2026.12.12`, `pytest==9.2.0`,
  `pyinstaller==6.22.3`.
- Rust engine supervisor `src-tauri/src/engine/`:
  - `launch.rs` resolution order (env override → resource layouts → staged build → dev venv/system Python),
  - `process.rs` spawn with env handshake, 5 s ready deadline, stdout reader thread, id-routed responses, dispatch
    of `job.*` notifications, 120 s probe / 30 s control timeouts, unhealthy-engine restart, process-group kill,
    startup sweep of `.vydexio-<jobId>` dirs and legacy `.jobId.part` / `.jobId.converted.ext` files,
  - `client.rs` typed `probe`/`download`/`cancel`/`shutdown`, `notifications.rs` event mapping, `protocol.rs`
    wire types and `wire_code`.
- Rust command wiring: `analyze_url` now calls the engine and returns the real union; `start_download` inserts the
  `waiting` row, dispatches `download`, and deletes the row on immediate rejection; new `cancel_download`.
  `AppState.engine`, warm-up at setup, `engine:status` events and shutdown on exit in `lib.rs`.
- Database: `get_download`, `mark_download_active`, `update_download_progress`, `complete_download`,
  `fail_download`, `set_download_status`, `delete_download`, `wire_code`; derived `downloaded_bytes`; +3 tests.
- Steady-state SSRF guard in `url_policy.rs`: DNS resolution rejects private/loopback/link-local answers; resolver
  failure is allowed so yt-dlp surfaces the honest network error.
- CI: new `engine` job (pytest matrix, macOS + Windows) and a `windows` job that builds the one-folder sidecar,
  runs `pnpm tauri build --bundles nsis`, and uploads the `.exe` (ADR-012). The `rust` job now runs `cargo test`.

### Changed
- `src-tauri/tauri.conf.json`: `bundle.resources` maps `"engine-dist": "engine"`; the committed
  `src-tauri/engine-dist/.gitkeep` keeps the resource path valid before the engine is built, so `cargo
  fmt/clippy/test` need no 30 MiB artifact. Release builds run `./scripts/build-engine.sh` first (ADR-014).
- `.gitignore` keeps `engine-dist/` contents ignored except `.gitkeep`; ESLint ignores `engine/**` (the Python venv
  ships a JS file).
- `engine/vydexio_engine/__main__.py`: breaks the stdin loop after `shutdown` so the packaged engine exits promptly.
- `docs/architecture/INTEGRATION_CONTRACTS.md`: probe union, method allowlist/schemas, `download` staging and
  cancellation rules, error `data` shape, timeout/reader rules, orphan sweep. `SECURITY.md`: staging-directory and
  atomic-write rules. `DECISIONS.md`: ADR-014. `SPRINT_PLAN.md`/`PROJECT_STATUS.md`: Sprint 8 closed.

### Notes
- Verified: `pytest engine/tests` **47/47**; `cargo fmt --check`; `cargo clippy --all-targets -- -D warnings`;
  `cargo test` **41/41**; `pnpm format:check`; `pnpm typecheck`; `pnpm lint` (**zero warnings**); `pnpm test`
  **159/159**; `pnpm build` green.
- Packaged end-to-end smoke: `ready` token echoed → `probe` → `download` → **969 201-byte** MP4 → `cancel` →
  `shutdown` exit 0, with no staging or `.part` leftovers.
- Deviation: staging moved from `<jobId>.part` to `.vydexio-<jobId>/` because yt-dlp's HTTP downloader strips a
  trailing `.part` from the output template (`undo_temp_name`) even with `--no-part`. `mediaKind` is advisory on
  the download wire schema (documented in the contract).
- Residual risk: a failed conversion removes the staged source (keep-on-failure scheduled with Sprint 10
  conversion work); video-only formats are not merged with audio yet (UI warns “No audio”); macOS `.dmg` resource
  layout is first exercised in Sprint 17, although `cargo` and Windows CI validate the mapping now.
- Pending manual work unchanged: pixel review, 1280×1024 resize, keyboard-only pass, no E2E harness until Sprint 15.

## [Unreleased] — Sprint 7 closed (2026-12-13)

### Added
- New Download page (`src/routes/new-download/`): `NewDownloadPage` orchestration, pure `newDownloadReducer`
  (URL gate, request-id cancellation, result→phase mapping, best ≤1080p-with-audio recommendation, tab/selection
  rules, `submitBlocker`, output filename), `UrlAnalyzer`, `PageIntro`/`AnalyzingPanel`/`FailurePanel`,
  `SourceSummary`, `FormatPicker`, `VideoFormatList`, `AudioConversionList`, `SaveToDevice`.
- All six designed states plus network error and submitting, with verbatim Figma copy: idle `3:1348`, video `3:3467`,
  audio `3:4154`, analyzing `3:3640`, unsupported `3:3767`, unavailable `3:3896`, restricted `3:4025`.
- Deterministic fixtures: `?analyze=video|audio|restricted|unavailable|unsupported|error|slow` with optional
  `?analyzeDelay=ms`; an in-memory queue for `start_download`/`list_queue` outside Tauri.
- Rust URL policy (`src-tauri/src/url_policy.rs`): `http(s)` only, embedded-credential rejection, local/private host
  blocking, percent-decoded title derivation, filename sanitization and output-name/extension helpers; 7 tests.
- Rust commands: `analyze_url` (policy check, typed `E_ENGINE_UNAVAILABLE` until Sprint 8), `start_download`
  (one `waiting` row via `db::insert_download`), `list_queue`, `choose_download_folder` (native picker +
  `settings::save`). `models.rs` gains `RestrictReason`, `MediaFormat`, `AudioTarget`, `AnalyzeResult`,
  `AnalyzeArgs`, `StartDownloadArgs`; `DownloadJob` gains `errorCode`/`errorMessage` (contract drift fix).
- `db.rs`: `insert_download`, `list_queue`, `row_to_download` (+2 tests). `settings.rs`: `save`.
  `error.rs`: `invalid_url`, `unsupported_scheme`, `blocked_host`, `engine_unavailable`, `ErrorCode::from_wire`.
- `src/lib/format.ts`: `formatDuration`, `formatMediaSize` (`~` prefix), `estimateAudioBytes`.
- CSP-safe `.vy-analyze-bar` sweep in `src/styles/global.css` (no inline styles; respects reduced motion).
- Tests: `src/routes/new-download/reducer.test.ts` (22) and `new-download.test.tsx` (14) covering every state, cancel,
  refusal, estimates, audio notes, double-submit, filename derivation and folder bootstrap.

### Changed
- `src/types/ipc.ts`: `AnalyzeArgs`, `StartDownloadArgs` mirror the contract.
- `src/lib/ipc.ts`: routes `analyze_url`, `start_download`, `list_queue`, `choose_download_folder` through fixtures
  outside Tauri; `src/lib/media-url.ts` now rejects embedded credentials.
- `docs/pages/02-new-download/`: `SPECIFICATION` (implementation notes), `COMPONENTS` (implemented props/composition),
  `INTERACTIONS` (request-id cancel, readable filename, Download-as-retry) and `ACCEPTANCE_CRITERIA` (checked items,
  verification log, deviations) updated. `COMPONENT_CATALOG` adds Tier 5; `DESIGN_TOKENS` adds the Sprint 7 usage
  note (no new tokens).
- `src-tauri/Cargo.toml`: adds `url` 2, `uuid` 1 (`v4`), `percent-encoding` 2. **No new JS runtime packages.**

### Notes
- Verified: `pnpm format:check`, `pnpm typecheck`, `pnpm lint` (**zero warnings**), `pnpm test` (**159/159**, 26
  files), `pnpm build` (CSS 32.95 kB gzip 7.48, JS 384.75 kB gzip 116.34), `cargo fmt --check`,
  `cargo clippy --all-targets -- -D warnings`, `cargo test` (**19/19**).
- Deviations: desktop analysis is `E_ENGINE_UNAVAILABLE` until Sprint 8 (fixtures drive every state); the Figma
  format + QUALITY sections collapse into one radio list (`start_download` takes one `formatId`); audio targets are
  inferred from the contract; the ready state adds “Analyze another link”; the output filename is shown read-only;
  start failure retries via Download; `/queue?job=<id>` highlight is deferred to Sprint 9.
- Pending manual work: pixel review (screenshots unreadable by the audit model), 1280×1024 resize, keyboard-only pass,
  and an E2E harness.

## [Unreleased] — Sprint 6 closed (2026-12-13)

### Added
- Rust SQLite layer: `src-tauri/src/db.rs` + `db/migrations/0001_init.sql` — `downloads`, `history`,
  `library_items`, `job_events` and a `schema_migrations` mirror; WAL/synchronous/foreign-key/busy-timeout pragmas;
  forward-only migrations via `PRAGMA user_version` (`rusqlite_migration`). Includes a one-statement stats aggregate,
  self-healing `first_run`, escaped `LIKE` search and cursor paging by `(added_at, id)`.
- Rust commands (`src-tauri/src/commands.rs`): `app_bootstrap` (settings, entitlement, storage, stats, firstRun,
  engine status), `list_library`, `open_file`, `reveal_in_folder`. File actions enforce provenance (download-root
  containment or an indexed library row). `src-tauri/src/{error,models,settings,state,storage}.rs` hold the typed
  `AppError`, camelCase IPC models, store-backed settings, shared state and symlink-safe storage accounting.
- Frontend IPC boundary: `src/types/ipc.ts` (contract mirror), `src/lib/ipc.ts` (`invoke` under `{ args }` plus
  fixtures outside Tauri), `src/lib/format.ts`, `src/lib/media-url.ts`, `src/lib/fixtures.ts`.
- Server state: `src/providers/BootstrapProvider.tsx` + `bootstrap-context.ts` using TanStack Query; one bootstrap
  query and `list_library(limit 6)`, degrades to empty recents if the library page fails.
- Overview page (`src/routes/overview/`): `OverviewView`, `Welcome`, `QuickDownloadCard`, `RecentList`,
  `WorkspaceCard` and the route container. Supports normal, first-run (`3:4293`), empty recents (`3:4464`), loading
  (`—` cards), engine-unavailable and bootstrap-error/retry states; Analyze hands `?url=…` to New Download without
  analyzing.
- `EmptyState` `variant="inline"` measured from `3:4464` (48px vertical padding, 32px icon, 20px/600 title,
  160px action).
- `RecentFileMenu` (`src/components/menus/Menus.tsx`) — the Open file / Open containing folder subset used by recent
  rows.
- Shell wiring: `StorageSummary`, `LocalStatusBar`, `AppShell` and `ActivityIndicator` now read live bootstrap values;
  the activity indicator shows “Checking downloads…” while the request is in flight.
- Tests: `src/routes/overview/overview.test.tsx` (normal, first-run, empty, engine-unavailable, loading, bootstrap
  error, URL validation, clipboard success/denial, row open/reveal/missing) and an `EmptyState` inline-variant test.
- Deterministic browser scenarios: `?scenario=normal|first-run|empty|engine-unavailable`.

### Changed
- `App` now creates one `QueryClient` per mount and wraps the shell in `QueryClientProvider` + `BootstrapProvider`.
- `src-tauri/Cargo.toml`: adds `rusqlite` (bundled), `rusqlite_migration`, `fs2`, `serde`, `serde_json`; dev
  `tempfile`. `src-tauri/src/lib.rs` opens/migrates the database, ensures the download folder and registers the new
  commands.
- `package.json`: adds `@tanstack/react-query` 5.108.7 (ADR-008).
- `docs/architecture/INTEGRATION_CONTRACTS.md`: `BootstrapPayload.stats`/`firstRun` and the `{ args }` invocation
  convention documented.
- Overview page spec, `COMPONENT_CATALOG.md` and `DESIGN_TOKENS.md` updated with the implemented components/geometry.

### Notes
- Verified: `pnpm format:check`, `pnpm typecheck`, `pnpm lint` (**zero warnings**), `pnpm test` (**123/123**, 24
  files), `pnpm build` (CSS 31.68 kB gzip 7.21, JS 356.36 kB gzip 109.41), `cargo fmt --check`,
  `cargo clippy --all-targets -- -D warnings`, `cargo test` (**10/10**).
- Debug builds report `engine: "ready"`; release builds report `"unavailable"` until the Python engine ships in
  Sprint 8 (documented deviation). The UI handles both states.
- Deviations: the `3:1334` 28px shield uses the shared 32px icon step; recents use `RecentFileMenu` rather than the
  full `FileActionsMenu`; `#2B2947`/`#33433D` recents tints remain unnamed and unused (`bg-thumb` is used).
- Raster screenshots are unreadable by this model; visual parity is based on `get_design_context` geometry and still
  needs a human/image-capable pass. 1280/1024 manual resize and E2E remain pending.

## [Unreleased] — Sprint 5 closed (2026-12-12)

### Added
- `MediaThumb` (`src/components/ui/media-thumb/MediaThumb.tsx`): media preview box from `3:3370`/`3:9298` — `#29394A`
  fill, 8px radius, `fill`/`video`/`square` ratios, kind glyph placeholders (`play`/`music`/`file`), optional
  duration chip and a `missing` overlay with a warning glyph.
- `MediaRow` (`media-row/MediaRow.tsx`): slot-driven row shared by History (`3:9297`), Library list (`3:9223`) and
  Overview recents (`3:1286`); 80px comfortable / 44px compact, Enter/Space activation, and ARIA row/cell roles with
  inherited column widths when rendered inside a `Table`.
- `MediaCard` (`media-card/MediaCard.tsx`): Library grid card from `3:3369` — `Surface` + 1px `Border`, 12px radius
  and padding, 132px preview, 13px/500 title, 11px meta/date, 10px `Success` marker and a hover/focus-revealed menu.
- `Table` (`table/Table.tsx`) + `table-context.ts`: 40px sticky header of 11px uppercase labels, ARIA
  `table`/`columnheader`/`row`/`cell` semantics, sortable columns with `aria-sort` and a cursor-paging footer slot.
- `StatCard` (`stat-card/StatCard.tsx`): Overview summary card from `3:1256` — 24px padding, 13px label + 18px icon,
  30px/600 tabular value (reuses `--text-h1`), 12px caption and `default`/`success`/`primary` tones.
- `ViewToggle` (`view-toggle/ViewToggle.tsx`): 40×40 segmented grid/list control from `3:3350`/`3:3354` with
  `aria-pressed` (selected treatment inferred).
- `Skeleton` (`skeleton/Skeleton.tsx`): `Elevated` fill + pulse loading placeholder, decorative by default and
  optionally a labelled `role="status"`.
- Tests for every new primitive: `MediaThumb`, `MediaRow`, `MediaCard`, `Table`, `StatCard`, `ViewToggle`, `Skeleton`;
  the gallery test now lists the new sections and exercises table sorting and the view toggle.

### Changed
- `src/styles/tokens.css`: new `--color-thumb` `#29394A` (`bg-thumb`) measured from the media preview fills.
- Dev gallery extended with MediaThumb, MediaCard, MediaRow, Table, StatCard, ViewToggle and Skeleton demos plus shared
  `HISTORY_COLUMNS`/`HISTORY_ROWS` constants and a `RowMenu` trigger.
- `docs/design/COMPONENT_CATALOG.md` and `DESIGN_TOKENS.md` updated with Sprint 5 measured geometry, the thumb token,
  media radius note and type measurements.

### Notes
- Verified: `pnpm typecheck`, `pnpm lint` (**zero warnings**), `pnpm test` (**106/106**, 23 files), `pnpm build`
  (CSS 30.82 kB gzip 7.05, JS 302.32 kB gzip 93.31), `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`.
- Gallery exclusion re-proven: data-display demo copy is absent from `dist/assets/*.js`.
- Figma wins over the page specs where they differ: card preview is wide (344.67×132) with an **8px** radius, History
  rows are **80px**, row thumbs **64×44** (specs said 16:9/12px, 56px, 64×36). `MediaThumb` still exposes 16:9 and 1:1
  ratios for later grids.
- `Table` uses ARIA roles rather than native `<table>` so one `MediaRow` serves History, Library and Overview (the
  History acceptance criteria allow equivalent grid roles). Sorting is presentational — the caller owns data order.
- `ViewToggle`'s selected state, the compact row spacing, the duration chip/missing overlay and `Skeleton` are
  inferred; no frame draws them.

## [Unreleased] — Sprint 4 closed (2026-12-12)

### Added
- `Dialog` primitive (`src/components/ui/dialog/Dialog.tsx`): renders through a portal on `document.body`, traps
  Tab/Shift+Tab, closes on Escape/scrim/close button, restores focus to the opener and locks page scroll with the
  `body.vy-modal-open` class. Supports an `initialFocusRef` so destructive dialogs focus the safe action.
- Eight designed dialogs (`src/components/dialogs/Dialogs.tsx`) with copy read verbatim from Figma: cancel download
  (`3:4907`), delete local file (`3:4924`), change download folder (`3:4941`), unsupported link (`3:4963`), download
  completed (`3:4980`), download failed (`3:4997`), update available (`3:5014`), source restriction (`3:5031`).
- `Menu`/`MenuItem` primitive plus `FileActionsMenu` (280×234), `DateSortMenu` (280×380) and `QueueActionsMenu`
  (264×268). ArrowUp/Down, Home/End, Escape/Tab and outside-pointer close; focus returns to the trigger.
- `ToastProvider`/`useToast` with a separate `toast-context.ts`: four tones, max three toasts (oldest dropped), 4 s
  auto-dismiss, manual dismiss and a polite live region.
- `EmptyState` panel matching `3:4679`/`3:4885`: 12px radius, `px-6 py-36`, 40px icon, 24px/600 title, one-line body
  and an optional 176×40 primary action.
- Tests for every new area: `Dialog`, `Dialogs`, `Menu` (including the three composed menus), `Toast`, `EmptyState`;
  the gallery test now opens a designed dialog and checks the safe-action focus.

### Changed
- `App` wraps `AppShell` in `ToastProvider`; the dev gallery renders dialogs, toasts, menus and empty states.
- `Icon` sizes extended with 32 (`size-8`) and 40 (`size-10`).
- `src/styles/tokens.css`: `--text-dialog-title` 22px, `--text-empty-title` 24px, `--radius-dialog` 16px.
- `src/styles/global.css`: `body.vy-modal-open` scroll lock.
- `docs/design/COMPONENT_CATALOG.md` and `DESIGN_TOKENS.md` updated with Sprint 4 measured geometry and tokens.

### Notes
- Verified: `pnpm typecheck`, `pnpm lint` (**zero warnings**), `pnpm test` (**78/78**, 16 files), `pnpm build`
  (CSS 27.81 kB, JS 302.29 kB), `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`.
- Gallery exclusion re-proven: dialog/toast/menu/empty-state gallery copy is absent from `dist/assets/*.js`.
- Count discrepancy recorded: the brief lists 9 dialogs, but `PAGE 04` has 8 dialog frames (`3:4907`–`3:5031`); the
  design system (`3:242`) adds Information/Destructive types only. All eight real dialogs are implemented.
- Overlay and menu keyboard behaviour is inferred (no interactive prototype); placement of toasts (bottom-right) and
  the 4 s/3-toast limits are product choices recorded in `SPRINT_PLAN.md`.

## [Unreleased] — Sprint 3 closed (2026-12-11)

### Added
- Nine Tier 0 primitives under `src/components/ui/`, each with its own test file: `Icon` (28 Figma exports),
  `Button`, `Input`, `Badge`, `Switch`, `Select`, `Checkbox` (inferred), `Tooltip` (inferred), `ProgressBar`, plus the
  local `cx()` class-name helper.
- `Button` gains `loading` (spinner + `aria-busy`, blocks input) and `fullWidth`; actions are Primary/Secondary/Danger,
  hover and disabled are CSS/native states.
- `Badge` covers Downloading, Completed, Paused, Failed, Waiting and Coming soon with optional dot and live-region role.
- `ProgressBar` uses native `<progress>`; `.vy-progress` rules in `@layer components` style the track/fill and the
  paused/completed colours without inline styles, keeping CSP `style-src 'self'`.
- Dev-only `/dev/components` gallery (`src/routes/dev-components/`) behind `import.meta.env.DEV`: palette, type scale,
  all 28 icons, and every component state. `scripts/dev.sh` now prints its URL.

### Changed
- `Icon` moved to `src/components/ui/icon/Icon.tsx`; 17 new SVGs added (warning, refresh, trash, file, chevron, copy,
  shield, list, grid, menu-more, music, link, arrow, x, check, pause, play, search) for 28 total. The normalisation pass
  rewrites `stroke="#9DA5B5"` to `currentColor` and strips the inline `style` attribute.
- `docs/design/COMPONENT_CATALOG.md`: Tier 0 rewritten with measured geometry (Button 160×40 13px/600, Input 360×48,
  Badge 112×28 12px/500, Select 240×40, Switch 36×20, Progress 280×6), inferred components marked, dependency order
  updated.
- `docs/design/DESIGN_TOKENS.md`: Sprint 3 type sizes recorded; icon list corrected to 28; badge tint pairs resolved
  (flat `Elevated` pill, coloured label only); token drift check documented as **not yet automated**.

### Notes
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (**48/48**, 11 files), `pnpm build` (CSS 26.17 kB, JS 300.50 kB),
  `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`.
- Gallery exclusion proven: gallery copy and variant text are absent from `dist/assets/*.js`; only the route-title
  string survives.
- Deviations recorded in `SPRINT_PLAN.md` Sprint 3: three Button action variants (not five); `min-w-28` badge floor;
  Select chevron rotated 90°; Checkbox/Tooltip inferred; native Switch; native `<progress>`.
- No new runtime dependencies; no raw hex in components.

## [Unreleased] — dev launcher (2026-12-11)

### Added
- `scripts/dev.sh` — one command to run the app for manual testing. Defaults to the desktop window
  (`pnpm tauri dev`); `--web` serves the same UI at `http://localhost:1420` for fast browser checks; `-- --flag`
  forwards extra flags to `tauri dev`/`vite`. It installs missing JS dependencies, refuses to start when port 1420
  is busy (Vite runs `strictPort`), and prints the route list plus the keyboard path to try.

### Notes
- Checked both modes: `--web` returns 200 with `<title>Vydexio</title>` and frees port 1420 on exit; desktop flag
  passthrough reaches the Tauri CLI. No app code changed.

## [Unreleased] — Sprint 2 closed (2026-12-10)

### Added
- Eleven real Figma icon exports in `src/assets/icons/` (home, plus, download, history, library, settings, user,
  folder, bell, sun, and the purple Vydexio mark), replacing the SVG templates left by Sprint 1.
- `Icon` primitive (`src/components/ui/Icon.tsx`): registry over `?raw` imports, one module-scope normalisation pass
  that rewrites `stroke="#9DA5B5"` to `currentColor` and strips the inline `style` the CSP rejects, plus 16/18/20/24
  size classes and an opt-in label.
- Sidebar composition: `Wordmark` (30×30 mark + 19px/700 "VYDEXIO"), `Sidebar` (224px, 16px padding, WORKSPACE
  overline, 8px gaps), `NavGroup`/`NavItem` (192×44 rows, measured active `Selection` + `Text`), `StorageSummary`
  (`3:329`), `ProfileGuest` (`3:335`).
- Header composition: `WindowHeader` (72px, 14px/600 title, activity indicator, theme/bell/account 32×32),
  `ActivityIndicator` (`3:345`), `IconButton`, and `WindowControls` (`3:362`, `− □ ×`) wired to Tauri window actions.
- `LocalStatusBar` (`3:365`) and `PageContainer` (persistent status line + scrollable content, 32/24/16 responsive
  inset), wired into `AppShell`.
- Keyboard navigation: per-group roving tabindex with ArrowUp/ArrowDown/Home/End and Space activation.
- Tests grew 4 → 9: shell regions, Figma nav order/labels, header + status copy, routing, roving arrows + Space,
  unknown-route fallback, shell snapshot, Windows caption cluster, macOS-native controls.

### Changed
- `src-tauri/capabilities/default.json` grants `core:window:allow-close`, `allow-minimize`, `allow-toggle-maximize`
  for the Windows/Linux caption cluster. Still no shell, fs, or http capabilities.
- `docs/design/COMPONENT_CATALOG.md`, `DESIGN_SYSTEM.md`, `DESIGN_TOKENS.md`: measured type sizes and the
  native-chrome rule recorded from the Figma nodes, superseding the earlier inferred values.
- `docs/roadmap/SPRINT_PLAN.md`: Sprint 2 marked **CLOSED** with evidence and deviations.

### Notes
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (9/9), `pnpm build` (66 modules, CSS 20.0 kB),
  `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`.
- Deviations recorded: ADR-013 keeps native decorations — macOS renders no duplicate header cluster, Windows/Linux
  draw the designed one and Windows keeps native decorations until the S17 packaging pass. The active nav icon stays
  `Secondary` (measured) instead of the catalog's inferred primary. Theme toggle and notifications are disabled with
  explicit labels until light tokens and a notification surface exist. Active-download count and engine copy are
  presentational placeholders until `app_bootstrap` (Sprint 6). Vite 8 / TypeScript 6 supersede the plan's pins.
- No domain behaviour yet; Sprint 3 (UI primitives) is next.
- GitHub Actions `ci` is green on the Sprint 2 commit (`1be7fd0`, run `48483954746`): both `web` and `rust` jobs pass.

## [Unreleased] — Sprint 1 closed (2026-12-10)

### Added
- Tauri 2 shell scaffold (`src-tauri/`) with window `1440×960` (min `1024×768`), CSP
  `default-src 'self'`, and a capability allowlist limited to `core/dialog/store/opener` (no shell).
- React 19 + TypeScript 6 (strict) + Vite 8 frontend with Tailwind v4 `@theme` tokens in
  `src/styles/tokens.css` (mirrors `docs/design/DESIGN_TOKENS.md`) and Inter as a bundled font.
- `AppShell` two-column layout (224px sidebar, 72px header, 32px content inset) and 8 placeholder routes
  (Overview, New Download, Download Queue, Download History, Media Library, Settings, Account & License, Pricing).
- Tooling: Vitest 5 + Testing Library + jsdom, ESLint 10 (type-checked) + Prettier 3, `@/*` path alias.
- GitHub Actions CI skeleton (`.github/workflows/ci.yml`) for web checks and Rust fmt/clippy on `macos-latest`.
- `README.md` with the real commands and distribution notes.

### Changed
- `docs/architecture/TECH_STACK.md` aligned to the installed reality: Vite 8, TypeScript 6, Rust edition 2024,
  FFmpeg/packaging notes reflecting ADR-009/011/012.
- `AGENTS.md` commands section now lists the real scaffold commands.

### Notes
- Verified: `pnpm typecheck`, `pnpm lint`, `pnpm test` (4/4), `pnpm build` (tokens emitted in CSS),
  `cargo fmt --check`, `cargo clippy --all-targets -D warnings`, `pnpm tauri dev` launches, and a debug bundle
  reported `inner_size=2880×1920` at `scale=2.0` (1440×960 logical).
- Deviations recorded: `HashRouter` (custom protocol has no history fallback); CSP retains `ipc:`/`asset:`/`data:`
  origins required by Tauri; app icons/sidebar mark are templates until brand assets land; Vite 8/TS 6 supersede the
  plan's Vite 7/TS 5.7+ pin.
- No feature behaviour was implemented; Sprint 2 is next.
- CI was fixed after its first run: `pnpm/action-setup` now reads the version from `package.json` instead of also
  receiving `version: 10` (that mismatch fails with `ERR_PNPM_BAD_PM_VERSION`), and the workflow uses the Node 24
  action majors (`checkout@v7`, `setup-node@v7`). Both jobs pass.

## [Unreleased] — planning and documentation phase

### Added
- `AGENTS.md` and `docs/README.md` as the entry points.
- Product definition: vision, users, MVP scope, non-goals, limitations, platform requirements.
- 10 architecture decision records (ADR-001 … ADR-010); ADR-009 left `Proposed`.
- Implementation rules and a reusable single-page implementation prompt template.
- Figma MCP connection in project `opencode.json`, verified with `whoami` (Team plan, Full seat).
- Full read-only audit of file `B0NxWF7EMbXefskx9MrXlY`: 8 pages, 108 top-level frames, 8 real screens, 9 dialogs,
  6 toast variants.
- Extracted 13 semantic color tokens, the Inter type scale (10–40px), radii (8/12), and the 4/8/12/16/24 spacing scale.
- Measured shell geometry: 1440×960 frame, 224px sidebar, 72px header, 1216×888 content, 32px inset.
- Architecture: tech stack evaluation, process model, repository layout, data flows, threat model, SQLite schema,
  and the full IPC/JSON-RPC contract.
- Design: system rules, tokens, component catalog (Button/Input/Badge/20 icons + shell + data + overlay tiers).
- Page specifications for all 8 real screens (specification, components, interactions, acceptance criteria).
- Implementation roadmap with Milestones 0–11 and per-milestone definition of done.
- `roadmap/SPRINT_PLAN.md`: 18 one-week sprints at 25–30 h/week, with calendar projection, cut lines,
  critical path, and a per-sprint risk register. Wired into `AGENTS.md` reading order and `PROJECT_STATUS.md`.

### Notes
- No application code, dependencies, or build output were created.
- The Figma file was not modified.
- Screenshots could not be reviewed (model without image input); pixel verification is outstanding and recorded.

## [Unreleased] — Sprint 0 closed (2026-12-09)

### Added
- `.node-version` pinning Node `24.23.0` (LTS) per project, so CI and non-interactive shells resolve the
  same Node the interactive shell gets from `fnm`.
- `scripts/setup-dev.sh` — check-only environment verifier with a human-readable table and a `--json` mode;
  exits `1` on any FAIL. It never installs anything.
- ADR-011 (unsigned builds, distribution limited to the author) and ADR-012 (Windows installers built in
  GitHub Actions, never locally).
- `Distribution targets` table and the unsigned/CI hard constraints in `AGENTS.md`.

### Changed
- ADR-009 moved from `Proposed` to **Approved**: the Homebrew FFmpeg build (`9.1`, `GPL-3.0-or-later`) is
  acceptable for private, non-distributed builds; it must be superseded by an LGPL build before any public
  distribution.
- `SPRINT_PLAN.md`: Sprint 0 marked **closed** with verified versions; full Xcode removed (Command Line Tools
  provide the SDK, `codesign`, `notarytool`, `stapler`, `hdiutil`); Sprint 1 gains the initial commit, private
  GitHub remote, and CI skeleton; Sprint 8 gains the Windows CI job; Sprints 16/17 rewritten for unsigned,
  CLT-only macOS packaging and a CI-built Windows `.exe`.
- `PROJECT_STATUS.md`: verified environment table added; blockers 1–6 resolved; remaining gaps are the missing
  git remote and Milestone 1 approval.
- `.gitignore`: `docs/` removed from the ignore list — documentation is a tracked deliverable, matching the
  file header and `AGENTS.md`.

### Notes
- Verified toolchain: Rust `1.100.1`, cargo `1.100.1`, rustup `1.29.3`, Node `24.23.0`, pnpm `10.30.3`,
  Python `3.12.16`, FFmpeg/ffprobe `9.1`, macOS SDK `26.2`.
- Full Xcode is **not installed and not required**; installing it would have cost 15–40 GB against 24 GiB free.
- No application code was created; stack startup is gated on Milestone 1 approval.
