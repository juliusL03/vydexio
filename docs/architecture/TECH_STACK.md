# Technology Stack

Every choice below is a decision with a cost. Anything not listed here needs an ADR before adoption.

## Summary

| Layer | Choice | Version target | Verdict |
|---|---|---|---|
| UI framework | React | 19.x | Adopt |
| Language | TypeScript | 6.x (strict) | Adopt |
| Build tool | Vite | 8.x | Adopt |
| Styling | Tailwind CSS | 4.x (CSS-first `@theme`) | Adopt |
| Desktop shell | Tauri | 2.x | Adopt |
| Core language | Rust | stable, edition 2024 | Adopt |
| Media engine | Python | **3.12** (pinned) | Adopt |
| Downloader | `yt-dlp` | pinned per release | Adopt, legally constrained |
| Media processing | FFmpeg | 9.x, pinned per build | Adopt for private builds (ADR-009) |
| Database | SQLite via `rusqlite` (bundled) | 3.45+ | Adopt |
| Server-state | TanStack Query | 5.x | Adopt |
| UI state | Zustand | 5.x | Adopt |
| Routing | React Router | 7.x (data router, memory/hash) | Adopt |
| Primitives | Radix UI (headless) | latest | Adopt |
| Icons | Custom set from Figma (20 outline icons) | — | Adopt |

## Frontend

**React 19 + TypeScript 6 + Vite 8.** Fast HMR, static assets out of the box, first-class Tauri support.
*Costs:* no SSR (irrelevant for desktop); React 19 ecosystem lag on some libraries.
*Rejected:* Svelte (smaller but less team familiarity), Next.js (server features unused, heavier).

**Tailwind v4.** The Figma design is token-driven; v4's `@theme` maps 1:1 to Figma variables with no config file.
*Costs:* v4 is young — some plugins lag; arbitrary values can hide design drift, so they are restricted by policy.
*Rejected:* CSS Modules (no design-token ergonomics), styled-components (runtime cost, drift risk).

**Radix primitives.** The Figma file has 9 dialogs, menus, toasts, and dropdowns that must be keyboard- and
screen-reader-correct. Radix provides behavior; styling comes entirely from our tokens.
*Costs:* extra dependency; components must be restyled to match Figma, not themed from a preset.

**TanStack Query + Zustand.** Split persisted/async data from ephemeral UI state (ADR-008).
*Rejected:* Redux (boilerplate for a local app), raw `useEffect` fetching (no cache/invalidation story).

## Desktop shell

**Tauri 2 + Rust.** 3–10 MB shell vs Electron's ~100 MB, a real permission model, native WebView on both OSes,
and first-class sidecar/updater/notification plugins.
*Costs:* Rust learning curve; WebView differences (WKWebView vs WebView2) must be tested per OS. Rust 1.100.1 is
installed; Windows behaviour is verified in CI, because Tauri cannot cross-compile (ADR-012).
*Security:* capabilities are opt-in. The `shell` plugin is **not** installed; the frontend cannot execute commands.
*Packaging:* macOS `.dmg` locally via `cargo tauri build --bundles dmg`; Windows NSIS `.exe` in GitHub Actions;
sidecars declared in `bundle.externalBin`. Builds are unsigned (ADR-011).

## Media engine

**Python 3.12 sidecar.** The format-extraction problem is genuinely hard and `yt-dlp` is the mature answer.
Running it out-of-process means a crash or a hang cannot take down the UI, and the engine can be tested headless.

*Why a sidecar and not embedded Python:* embedded interpreters break on ABI, extension modules, and PyInstaller.
*Why not localhost HTTP:* adds a listening socket, port conflicts, firewall prompts, and a request-forgery surface
for any local process. Stdio JSON-RPC has none of that (ADR-002).
*Costs:* 40–70 MB per platform, per-architecture builds, protocol discipline (stdout is data only).

**`yt-dlp`** is Unlicense/public-domain. It is used strictly for URLs the user is authorized to download.
It is *not* a DRM or paywall tool; the product refuses those cases rather than forwarding them.

**FFmpeg** handles remux, audio extraction, and thumbnail generation. Licensing matters (ADR-009):
an LGPL build keeps distribution obligations manageable. Codec coverage is intentionally limited to what the
LGPL build provides.

## Data

**SQLite (bundled via `rusqlite`).** Zero-install, transactional, single-file, ideal for a local library.
*Costs:* single-writer; acceptable because Rust is the only writer (ADR-003) and writes are event-driven.
*Rejected:* JSON files (no query/filter), Postgres/embedded server (absurd for a desktop app).

**`tauri-plugin-store`** for preferences only (ADR-004).

## Tooling

Vitest + React Testing Library (unit/component), Playwright via `tauri-driver` (E2E), `pytest` (engine),
`cargo test` (core), ESLint + Prettier + `ruff` + `clippy`.

## Environment prerequisites (not yet satisfied)

| Tool | Required | Current |
|---|---|---|
| Rust | stable + `rustup` | missing |
| Node | 24 LTS | v25.6.1 (non-LTS) |
| pnpm | 10.x | 10.30.3 ✅ |
| Python | 3.12 | 3.14.7 ⚠️ |
| FFmpeg | LGPL build | missing |
| Xcode | full (for signing) | CLT only ⚠️ |

Pinning is deliberate: odd-numbered Node releases and brand-new Python minors are the two most common causes of
"works on my machine" failures for Tauri + PyInstaller.
