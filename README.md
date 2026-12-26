# Vydexio

Local-first media downloader and library for **macOS** and **Windows**. Paste an authorized direct media
link, download it, convert it, and manage the result — everything stays on your machine.

> **Status:** Sprint 2 — app shell and navigation. No downloading yet. The phase tracker is
> [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).

## Stack

| Layer        | Choice                                                  |
| ------------ | ------------------------------------------------------- |
| UI           | React 19 · TypeScript 6 (strict) · Vite 8 · Tailwind v4 |
| Shell / IPC  | Tauri 2 (Rust)                                          |
| Media engine | Python 3.12 sidecar (JSON-RPC over stdio)               |
| Processing   | FFmpeg (remux, audio extraction)                        |
| Data         | SQLite, owned by Rust                                   |

## Prerequisites

Node 24 (pinned in `.node-version`), pnpm, Rust stable, Python 3.12, FFmpeg.
Run the checker before anything else:

```sh
./scripts/setup-dev.sh
```

It prints a table and exits non-zero if something is missing. It never installs anything.

## Commands

```sh
./scripts/dev.sh      # run the app for manual testing (desktop window)
./scripts/dev.sh --web    # same UI in the browser, faster to iterate
./scripts/build-engine.sh # build + stage the Python sidecar (before a release bundle)
pnpm install          # install JS dependencies
pnpm tauri dev        # run the desktop app with HMR (no preflight checks)
pnpm test             # vitest (jsdom + Testing Library)
pnpm lint             # eslint
pnpm typecheck        # tsc --noEmit
pnpm build            # typecheck + production frontend build
pnpm tauri build      # bundle the app for the current OS
```

Rust and Python checks live beside their sources:

```sh
cargo fmt    --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test   --manifest-path src-tauri/Cargo.toml
engine/.venv/bin/python -m pytest engine/tests
```

## Layout

```
src/            React app (routes/, components/, lib/, stores/, styles/, test/)
src-tauri/      Rust shell, capabilities, icons
engine/         Python sidecar (`vydexio_engine` package, tests, PyInstaller build)
docs/           product, architecture, design, page specs, roadmap
scripts/        developer tooling
```

Full tree and naming rules: [`docs/architecture/PROJECT_STRUCTURE.md`](docs/architecture/PROJECT_STRUCTURE.md).

## Distribution

Unsigned, private builds ([ADR-011](docs/DECISIONS.md)):

- **macOS:** `./scripts/build-engine.sh && cargo tauri build --bundles dmg` — runs locally; Command Line Tools are
  enough, no Xcode. The engine is staged as a one-folder resource (ADR-014).
- **Windows:** built on GitHub Actions `windows-latest` ([ADR-012](docs/DECISIONS.md)) — Tauri cannot
  cross-compile from macOS. CI builds the sidecar before the NSIS installer.

### Personal install (macOS)

Download `Vydexio_<version>_aarch64.dmg` from
[GitHub Releases](https://github.com/juliusL03/vydexio/releases), open it, and drag **Vydexio** to **Applications**
(the DMG includes an Applications shortcut).

Because these builds are unsigned and not notarized for personal use ([ADR-011](docs/DECISIONS.md)), macOS
Gatekeeper may show **“Vydexio Not opened — Apple could not verify ‘Vydexio’ is free of malware…”** or
**“Vydexio is damaged and can’t be opened”**. This is a quarantine warning, not a corrupted download. Clear it once
after copying the app to Applications:

```sh
xattr -dr com.apple.quarantine /Applications/Vydexio.app
```

Then open Vydexio normally. Alternatively, go to **System Settings → Privacy & Security** and click **Open Anyway**
next to the blocked Vydexio message. On Windows, SmartScreen may warn — choose **More info → Run anyway**.

## Ground rules

Authorized, directly downloadable media only. No DRM bypass, no authentication bypass, no geo-restriction
bypass, no paywall circumvention. See [`docs/architecture/SECURITY.md`](docs/architecture/SECURITY.md).
