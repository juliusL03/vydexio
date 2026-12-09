# Implementation Roadmap

Ordered so that every milestone is independently verifiable. No milestone starts before its dependencies are met.
Screen order follows the real Figma inventory, not the original brief's assumed list.

**Global definition of done:** code reviewed, tests green, docs updated, and the milestone's acceptance evidence
recorded in `PROJECT_STATUS.md`. "It builds" is not done.

---

## Milestone 0 — Preparation and approval

**Scope:** resolve environment blockers; confirm architecture decisions; approve the plan.
**Dependencies:** none.
**Docs:** `AGENTS.md`, `PROJECT_STATUS.md`, `DECISIONS.md`, this roadmap.
**Deliverables:** Rust toolchain, Node LTS, Python 3.12, FFmpeg (LGPL) installed; ADR-009 reviewed; user approval.
**Testing:** `cargo --version`, `python3.12 --version`, `ffmpeg -version`, `pnpm --version` all succeed.
**DoD:** every blocker in `PROJECT_STATUS.md` is either resolved or explicitly accepted as a risk.

---

## Milestone 1 — Desktop foundation and app shell

**Scope:** Tauri 2 scaffold, React 19 + TS + Vite 7 + Tailwind v4, routing, tokens, AppShell (Sidebar 224 / Header 72 /
content 888) with the eight nav destinations as placeholder routes, status bar, window controls per platform.
**Dependencies:** M0.
**Docs:** `SYSTEM_ARCHITECTURE.md`, `PROJECT_STRUCTURE.md`, `DESIGN_SYSTEM.md`, `DESIGN_TOKENS.md`, `SECURITY.md`.
**Deliverables:** runnable app window at 1440×960 and 1024×768; dark theme; nav highlighting; no page content yet.
**Testing:** shell renders at both sizes; nav keyboard traversal; zero console errors; capability file contains no shell plugin.
**DoD:** `pnpm tauri dev` runs on macOS; the shell is pixel-comparable to `3:282` + `3:343`; tokens file matches
`DESIGN_TOKENS.md`.

---

## Milestone 2 — Shared UI components and design system

**Scope:** Icon (20), Badge (6), Button (5), Input (3), Switch/Select, ProgressBar, Dialog + 9 variants, Toast,
FileActionsMenu, MediaThumb, MediaRow/Card, EmptyState, StatCard, Table.
**Dependencies:** M1.
**Docs:** `COMPONENT_CATALOG.md`, `DESIGN_SYSTEM.md`, `DESIGN_TOKENS.md`.
**Deliverables:** a component gallery route (`/dev/components`, dev-only) exercising every variant and state.
**Testing:** component tests per state; visual check against `3:39`; keyboard/focus for dialog and menu.
**DoD:** every catalog row exists, is documented, and is used by at least one placeholder; no raw hex in component code.
**Note:** the audit could not read images — pixel comparison must be done by a human or an image-capable model here.

---

## Milestone 3 — Overview

**Scope:** `01-overview` with first-run variant, quick paste → handoff, stats, recents.
**Dependencies:** M2; `app_bootstrap` returning real (possibly empty) data.
**Docs:** `docs/pages/01-overview/*`.
**Deliverables:** page renders all states; navigation to New Download; storage summary in the sidebar.
**Testing:** unit + component + E2E per the page's acceptance criteria.
**DoD:** all acceptance criteria checked; no counter computed in the renderer.

---

## Milestone 4 — New Download (UI only)

**Scope:** `02-new-download` with idle, analyzing, ready-video, ready-audio, unsupported, unavailable, restricted,
plus network-error and submitting. Backed by a **fixture** analyze service.
**Dependencies:** M2.
**Docs:** `docs/pages/02-new-download/*`.
**Deliverables:** full state machine; format/audio lists; start button creating a `waiting` job row.
**Testing:** reducer tests for all states; no download actually starts.
**DoD:** every designed state reachable; refusal states have no bypass affordance.

---

## Milestone 5 — Engine integration and direct downloads

**Scope:** Python sidecar packaged; JSON-RPC protocol; `probe` and `download` for direct MP4/WebM/MP3; path
sanitization; cancellation; progress stream; completion → file on disk.
**Dependencies:** M4; M1 (process supervision).
**Docs:** `INTEGRATION_CONTRACTS.md`, `SECURITY.md`, `DATA_FLOW.md`.
**Deliverables:** a real download from a direct URL; job persisted; `download:completed` emitted.
**Testing:** `pytest` for probe/download/policy; Rust integration test with a local fixture HTTP server; refusal matrix
(DRM/auth/geo) returns the right codes.
**DoD:** a 100 MB file downloads with correct size and no partial file left on cancel; engine crash restarts cleanly.

---

## Milestone 6 — Download queue

**Scope:** `03-download-queue`: concurrency, pause/resume (range-aware), cancel with confirm, retry, clear, filters,
event coalescing, restart reconciliation.
**Dependencies:** M5.
**Docs:** `docs/pages/03-download-queue/*`; `DATABASE_DESIGN.md`.
**Deliverables:** multi-job queue surviving restart; interrupted jobs recoverable.
**Testing:** event-storm test; restart recovery; pause/resume against a range-capable and a non-range server.
**DoD:** acceptance criteria met; no row stuck in a transitional state.

---

## Milestone 7 — History and Library

**Scope:** `04-download-history` and `05-media-library`: cursor pagination, search/filter/sort, index scan, missing
detection, trash-based delete, preview.
**Dependencies:** M6.
**Docs:** both page folders; `DATABASE_DESIGN.md`.
**Deliverables:** history reflects every attempt; library indexes completed downloads and survives external deletion.
**Testing:** pagination stability at 1 000 rows; SQL injection attempts; trash semantics on both OSes; preview fallbacks.
**DoD:** history deletion never touches files; library never silently drops rows.

---

## Milestone 8 — Settings and local preferences

**Scope:** `06-settings`: processing/storage/behavior/about groups, folder picker + validation, temp management,
persistence, dirty/save/reset.
**Dependencies:** M6 (concurrency), M2.
**Docs:** `docs/pages/06-settings/*`; `DECISIONS.md` ADR-004.
**Deliverables:** all settings persisted; folder change validated; clear-temp reports bytes.
**Testing:** validation matrix; corrupted-store fallback; restart persistence.
**DoD:** acceptance criteria met; no setting requires a restart.

---

## Milestone 9 — FFmpeg and media processing

**Scope:** audio extraction/conversion targets, remux, thumbnails; codec matrix limited to the LGPL build.
**Dependencies:** M5; ADR-009 approved.
**Docs:** `docs/pages/02-new-download/*` (audio), `SECURITY.md` (licensing), `DECISIONS.md`.
**Deliverables:** M4A/MP3/Opus/FLAC outputs; thumbnails for library cards; source retained on conversion failure.
**Testing:** per-codec fixtures; failure injection (missing ffmpeg, unsupported codec); no intermediate left behind.
**DoD:** conversion failure never deletes the source; license notices bundled.

---

## Milestone 10 — Account and licensing architecture

**Scope:** `07-account-license` and `08-future-pricing` as honest, static surfaces; entitlement contract; no payments.
**Dependencies:** M2.
**Docs:** both page folders; ADR-010.
**Deliverables:** local entitlement read; Pricing marked planned; zero network.
**Testing:** zero-invoke/zero-fetch assertions; disabled-CTA accessibility.
**DoD:** no payment SDK in the dependency graph; no price invented.
**Reminder:** payments, licensing enforcement, and billing are **not** MVP and require a separate approved milestone.

---

## Milestone 11 — Packaging, signing, and release readiness

**Scope:** macOS `.app`/`.dmg` (arm64 + x64) and Windows `.msi`/`.exe`; sidecar per target triple; FFmpeg bundling;
updater keys; notarization/Authenticode; crash-free smoke runs; license notices.
**Dependencies:** M1–M10.
**Docs:** `SECURITY.md`, `PROJECT_STATUS.md`, release checklist.
**Deliverables:** installable builds on both OSes with working downloads, queue, library, settings.
**Testing:** clean-machine install; update from N-1; firewall/network-off behavior; sidecar missing/failed; uninstall
leaves user files intact.
**DoD:** signed artifacts; updater verifies signatures; a fresh machine can download a direct MP4 end to end.

---

## Sequencing rationale

- The shell precedes components so every component is built inside its real layout.
- New Download (UI) precedes the engine so failure/refusal states are designed and testable before real network work.
- Queue precedes History/Library because both are fed by completion events.
- Settings waits for concurrency semantics to exist, avoiding invented option lists.
- FFmpeg is deliberately after the download loop: a working download without conversion is a shippable MVP slice.
- Packaging is last but not optional; it is where sidecar and licensing problems surface.

## Out of scope for this roadmap

Subscriptions, billing, accounts, cloud sync, mobile, browser extension, torrents, bulk import, duplicate detection,
FTS search, and drag-to-reorder. Each requires its own milestone and design.
