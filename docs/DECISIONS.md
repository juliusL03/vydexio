# Architecture Decision Records

Format: **ID · Decision · Status · Context · Alternatives · Consequences.**
Status values: `Proposed`, `Approved`, `Superseded`, `Rejected`.

---

## ADR-001 — Tauri 2 over Electron

**Status:** Approved
**Context:** Need a small, fast, secure desktop shell for macOS + Windows with a web UI.
**Decision:** Tauri 2 with Rust core.
**Alternatives:** Electron (≈100 MB baseline, Node in production, weaker default isolation); Flutter/native (loses web UI reuse).
**Consequences:** Small bundles and a strong capability/permission model; requires a Rust toolchain and per-OS build machines; WebView differences between macOS (WKWebView) and Windows (WebView2) must be tested explicitly.

---

## ADR-002 — Python engine as a packaged sidecar, JSON-RPC over stdio

**Status:** Approved
**Context:** The download/format ecosystem is Python-first (`yt-dlp`); the UI is not.
**Decision:** Python 3.12 packaged with PyInstaller (one-folder), shipped as a Tauri `externalBin`, spawned and supervised by Rust. Protocol: **newline-delimited JSON-RPC 2.0 over stdin/stdout**. No HTTP listener, no open ports.
**Alternatives rejected:** localhost HTTP server (port conflicts, firewall prompts, new attack surface); embedding Python (fragile ABI, packaging pain); pure-Rust downloader (loses mature format handling).
**Consequences:** +40–70 MB per platform; per-architecture builds required (no cross-compiling); stdout must be strictly protocol-only (logs go to stderr); Rust owns process lifecycle, restart, and orphan cleanup.

---

## ADR-003 — Rust owns SQLite; Python is stateless

**Status:** Approved
**Context:** Two processes writing one SQLite file risks `SQLITE_BUSY`, schema drift, and double migrations.
**Decision:** Only the Rust core opens the database (`rusqlite`, bundled SQLite). Python receives job parameters, streams events, and writes no rows.
**Alternatives rejected:** Python owns DB (UI reads become indirect and slow); shared DB with WAL (contention, two migration owners).
**Consequences:** All persistence logic is in one language with one migration path; Python stays unit-testable without a DB; Rust must persist progress events, which is cheap and gives crash-safe history.

---

## ADR-004 — Persist preferences with `tauri-plugin-store`, domain data in SQLite

**Status:** Approved
**Context:** Settings are small, flat, and need fast synchronous reads at startup.
**Decision:** Preferences (theme, download folder, concurrency, format defaults) live in a versioned JSON store via `tauri-plugin-store`; downloads/history/library live in SQLite.
**Alternatives rejected:** Everything in SQLite (more migration overhead for trivial prefs); everything in JSON (no query/filter performance for history and library).
**Consequences:** Two persistence mechanisms to document; the store must never hold secrets or license tokens.

---

## ADR-005 — Strict capability allowlist; no shell plugin

**Status:** Approved
**Context:** Desktop apps are a high-value target for path traversal and command injection.
**Decision:** Tauri capabilities grant only `core:*` essentials plus dialog/fs/opener/store/updater with scoped paths. `shell` plugin is not installed. The frontend cannot spawn processes; only named Rust commands can.
**Consequences:** Some conveniences require a dedicated command instead of a generic plugin; that is intentional.

---

## ADR-006 — Direct URLs and permitted sources only; engine-level refusal

**Status:** Approved
**Context:** Legal and platform-policy risk.
**Decision:** URL scheme allowlist (`http`, `https`), SSRF guard against private/loopback/link-local addresses, and a Python-side refusal list for DRM-protected/authenticated-only content. Failures surface as "permission restricted" / "unsupported", never as silent bypass attempts.
**Consequences:** Covering every site is explicitly not a goal; unsupported links are a designed outcome, not a bug.

---

## ADR-007 — Tailwind v4 CSS-first tokens generated from Figma variables

**Status:** Approved
**Context:** Figma defines 13 semantic colors + space/radius tokens.
**Decision:** Define tokens once in `src/styles/tokens.css` using Tailwind v4 `@theme` (dark), with `:root[data-theme="light"]`
overrides for the light palette. No parallel token system.
**Consequences:** Token drift is detectable by diffing `DESIGN_TOKENS.md` against `tokens.css`; dark theme is the designed
default, light theme is a documented secondary sourced read-only from Figma frames `3:5331`, `3:9844`, `3:13044`
(`Warning`, `Error`, `Thumb` have no Figma light variables and use documented derived values).

---

## ADR-008 — TanStack Query for server-state, Zustand for ephemeral UI state

**Status:** Approved
**Context:** Desktop apps mix persisted data with rapid transient UI state (selection, dialogs, filters).
**Decision:** Tauri command results and download events flow through TanStack Query caches; purely local UI state uses Zustand. No global Redux.
**Consequences:** One source of truth per concern; event-driven invalidation must be documented (`DATA_FLOW.md`).

---

## ADR-009 — FFmpeg build and licensing scope

**Status:** Approved (2026-12-09)
**Context:** Remux/convert and audio extraction require FFmpeg. GPL vs LGPL builds carry different distribution
obligations, but those obligations only attach when a build is **distributed**.
**Decision:** Use the Homebrew FFmpeg build (verified `GPL-3.0-or-later`, version 9.1) for local development and for
private, non-distributed builds. Bundled codec use stays within remux (`-c copy`) plus AAC/MP3/Opus/FLAC encoding.
**Alternatives:** An LGPL build — required only if the app is ever distributed; system FFmpeg — unreliable on Windows.
**Consequences:** No licensing obligation arises because nothing is published. **If the app is ever distributed, this
ADR must be superseded:** switch to an LGPL build, ship license texts, and record build provenance. The conversion
matrix defined in `DATA_FLOW.md` is already LGPL-compatible, so that switch is a build change, not a rewrite.

---

## ADR-011 — Unsigned builds; distribution limited to the author

**Status:** Approved (2026-12-09)
**Context:** The product is for personal use. Apple notarization requires the $99/year Developer Program; Windows
Authenticode requires a paid certificate. **Neither requires full Xcode** — Command Line Tools ship `codesign`,
`notarytool`, `stapler`, `hdiutil`, and the macOS SDK (`MacOSX.sdk` 26.2).
**Decision:** Ship unsigned artifacts. macOS: `.dmg` from `cargo tauri build --bundles dmg`. Windows: NSIS `.exe`.
No certificates, no notarization, no Authenticode, no Xcode install.
**Consequences:** On the author's own Mac there is no prompt (locally built files carry no quarantine flag). Copied to
another Mac, the app warns once (right-click → Open). Windows shows SmartScreen once ("More info → Run anyway").
Sharing the app requires superseding this ADR **and** ADR-009.

---

## ADR-012 — Windows installers are built in GitHub Actions, not locally

**Status:** Approved (2026-12-09)
**Context:** Tauri cannot cross-compile to Windows from macOS: the MSVC linker, the NSIS/WiX bundler, and a Windows
PyInstaller build all require a Windows host. A Windows VM needs ~50–70 GB; this machine has 24 GiB free.
**Decision:** Build the Windows `.exe` on GitHub Actions `windows-latest` (Node 24, Rust stable, Python 3.12) and
upload it as a workflow artifact. The workflow lands at Sprint 8 and is reused for releases.
**Alternatives rejected:** local Windows VM (no disk), second machine (none available), cross-compilation (unsupported
by Tauri on every framework).
**Consequences:** Releases need a network round-trip and a GitHub remote with Actions minutes (private repo: 2 000
min/month, Windows counts 2×). Local iteration stays macOS-only; Windows behaviour is verified in CI and on install.

---

## ADR-010 — Product scope excludes payments in MVP

**Status:** Approved
**Context:** Pricing/account screens exist in Figma as concepts.
**Decision:** Ship `Account & License` as a local guest/entitlement-ready surface and `Pricing` as an informational "coming soon" page. No payment SDK, no network billing calls, no license enforcement in MVP.
**Consequences:** Pricing screens are documentation-only until a separate milestone is approved.

---

## ADR-013 — Native window decorations; platform-conditional header controls

**Status:** Approved (2026-12-10)
**Context:** Every Figma screen draws a 63×24 Windows-style caption cluster at `x1121` inside the 72px header (`3:362`).
Sprint 1 kept Tauri's native decorations, which already provide macOS traffic lights and Windows caption buttons. Drawing
a second cluster on macOS would duplicate the native controls; going frameless would require a custom drag region and
loses native window behaviours (edge resize, rounded corners) that this app does not otherwise need.
**Decision:** Keep native decorations. macOS uses the native traffic lights and the header renders nothing in the
control slot. Windows/Linux render the designed 63×24 caption cluster (`− □ ×`, 16px glyphs) wired to
`core:window:allow-minimize`, `allow-toggle-maximize`, and `allow-close`. The activity indicator still collapses below
1200px, as designed.
**Alternatives rejected:** frameless window with custom chrome (drag/resize/rounded-corner regressions, untestable
without image review); drawing macOS traffic lights inside the header (duplicate controls); keeping the caption cluster
on macOS (non-native and misleading).
**Consequences:** The macOS header is 63px narrower than the mock at the right edge; the Figma pixel comparison must
account for the native title bar. If custom chrome is ever adopted, the cluster component already exists and `ADR-013`
must be superseded. Windows native decorations remain until the S17 packaging pass; the in-app cluster is the designed
surface and is verified there.

---

## ADR-014 — Engine ships as a PyInstaller one-folder resource

**Status:** Approved (2026-12-14)
**Context:** The Python sidecar must ship inside both the macOS `.app` and the Windows install folder. Tauri's
`externalBin` accepts one file per target triple, while PyInstaller one-file bundles re-extract to a temp directory
on every launch and must re-execute themselves for yt-dlp. One-folder keeps the engine executable as
`sys.executable`, which the yt-dlp child-process hand-off relies on.
**Decision:** Build the engine with PyInstaller in **one-folder** mode (`engine/build/pyinstaller.spec`), stage it at
`src-tauri/engine-dist/vydexio-engine`, and copy the whole tree with `bundle.resources` as `engine`. The driver
resolves, in order: `VYDEXIO_ENGINE_BIN`, `resource_dir/engine/<exe>`, `resource_dir/engine/vydexio-engine/<exe>`,
`resource_dir/<exe>`, the staged repo build (dev), then the engine virtualenv/system Python (debug builds only).
A committed `src-tauri/engine-dist/.gitkeep` keeps the resource path valid before the engine is built, so
`cargo fmt`/`clippy`/`test` do not require a 30 MiB artifact; release builds must run `./scripts/build-engine.sh`
(or `python engine/build/build.py` on Windows) first.
**Alternatives rejected:** one-file (`externalBin`-friendly but per-launch extraction cost and temp cleanup);
committing the artifact (30 MiB, stale binaries); requiring a full engine build before every `cargo` command.
**Consequences:** Windows CI builds the engine before the NSIS bundle (ADR-012); the engine build script runs a
handshake smoke test so a broken artifact fails the build, not the first download. The macOS developer machine still
uses the debug fallback so `pnpm tauri dev` works without rebuilding the sidecar.

---

## ADR-015 — Playlists page (spec-driven, no Figma frame yet)

**Status:** Proposed (2026-12-23)
**Context:** The user requested an in-app playlists/player page (create playlist/folder/jam, continuous playback, shuffle/previous/play-pause/next/mute/volume/seek). No Figma frame exists in `B0NxWF7EMbXefskx9MrXlY` for this screen, and the feature is not in the current roadmap/sprint plan.
**Decision:** Implement a single `/playlists` screen as a spec-driven addition using existing design tokens/components (`docs/pages/09-playlists/`). "Jam" is defined as a local temporary session queue (no social/network sync). Playback is in-app via webview media elements (`<video>`/audio) loading local library files through `convertFileSrc`; no external-app playback. Player-control icons not present in Figma exports (`previous`, `next`, `shuffle`, `volume`, `volume-mute`) were added as local SVGs matching the existing icon style.
**Alternatives rejected:** Block until a Figma frame is produced (user asked to build now); open files in OS default app (conflicts with request); add a social/online Jam (conflicts with local/offline scope and ADR-006/ADR-010 posture).
**Consequences:** This is an explicit deviation from "Figma is the visual source of truth" for this one screen; a Figma frame should be added later and the spec reconciled. Nav order now includes Playlists after Media Library (shell test updated). Follow-up work: promote player to persistent shell bar (separate task), add "Add to playlist" from Library, and confirm WebView codec coverage for all supported containers.

---

## ADR-016 — Dedicated Browser page with embedded YouTube webview

**Status:** Proposed (2026-12-24; revised 2026-12-24)
**Context:** The user wants to browse YouTube inside Vydexio, see the current page URL in an address bar, and pass that
link to Analyze/New Download. No Figma frame exists for this screen, and the main webview's CSP is intentionally strict
(`default-src 'self'`). An initial prototype embedded the browser at the top of Overview but produced generic
"browser action failed" errors (StrictMode mount/cleanup races closing the child webview before actions ran).
**Decision:** Provide a dedicated `/browser` route as the first item in the primary sidebar (above Overview), with
`BrowserPanel` (`src/routes/browser/BrowserPanel.tsx`) and a Tauri v2 child webview (`src-tauri/src/browser.rs`,
requiring the `unstable` Tauri feature for `Window::add_child`). The child webview loads
`https://www.youtube.com`, emits `browser://navigated` URL updates, syncs bounds on scroll/resize, and passes the
current URL to `/new-download?url=...` on Analyze. Each React mount owns a session token: `browser_open` records the
owner and `browser_close` only closes when the token matches, so stale StrictMode cleanups cannot kill the active
webview. Pressing Analyze hides (rather than closes) the child webview via zero bounds; `browser_resume` re-shows it
and transfers token ownership to the returning mount, so Back from New Download keeps the exact same YouTube page and
playback state instead of reloading YouTube home. Controls stay disabled until `browser_open` resolves, and each
action reports a specific error title.
All `browser_*` commands follow the project's `{ args }` single-argument IPC convention with typed `Deserialize`
argument structs and `AppError` returns (a flat-signature bug initially made every desktop browser action fail with
`"Could not open the browser"`). Only http/https navigation is permitted, and the child webview has no Tauri
capabilities (`default.json` targets `main` only), so main-app IPC is not exposed to remote pages.
**Alternatives rejected:** `<iframe>` in the main webview (YouTube blocks embedding, cross-origin URL is unreadable,
main CSP would have to be loosened); separate browser window (not embedded in the app shell); browser panel on
Overview (user requested a separate sidebar page; also overlapped the designed Overview layout); auto-downloading on
navigation (conflicts with explicit Analyze and existing validation flow).
**Consequences:** Spec-driven `/browser` page with no Figma frame; Overview returns to its designed layout. Manual
desktop QA must verify child-webview placement on macOS/Windows (title-bar offset, scroll, resize), URL updates,
Back/Forward/Reload, and cleanup when leaving Browser. Web/preview mode renders the address bar and Analyze handoff
with a placeholder.
