# AGENTS.md — Vydexio

Read this file first in every session. It is the entry point for any agent or developer.

## What this project is

Vydexio is a cross-platform desktop media downloader and local media manager for **macOS** and **Windows**.
Stack: **React + TypeScript + Vite + Tailwind v4** (UI), **Tauri 2 + Rust** (shell, IPC, database, filesystem),
**Python 3.12** sidecar (media probing/download workers), **FFmpeg** (remux/convert), **SQLite** (local data).

## Current state

**Documentation and planning phase.** No application code exists. Do not scaffold the app, install
dependencies, or implement UI until `docs/PROJECT_STATUS.md` says the phase has moved to implementation.

## Mandatory reading order

1. `docs/PROJECT_STATUS.md` — what is done, what is next, what is blocked.
2. `docs/roadmap/SPRINT_PLAN.md` — the current sprint's scope and exit criteria. Do not work outside it.
3. `docs/IMPLEMENTATION_RULES.md` — non-negotiable working rules.
4. `docs/DECISIONS.md` — approved architecture decisions (ADR log).
5. The page spec for the screen you are touching: `docs/pages/<nn>-<screen>/`.
6. Shared UI contracts: `docs/design/DESIGN_SYSTEM.md`, `docs/design/COMPONENT_CATALOG.md`, `docs/design/DESIGN_TOKENS.md`.
7. `docs/architecture/INTEGRATION_CONTRACTS.md` before touching IPC, DB, or the Python engine.

## Hard constraints

- **One page per task.** Never implement two unrelated screens in one change.
- **Figma is the visual source of truth** (file key `B0NxWF7EMbXefskx9MrXlY`). Frame IDs are recorded in
  `docs/design/SCREEN_INVENTORY.md`. Read only the frames you need.
- **Never modify the Figma file.** Read-only tools only (`get_metadata`, `get_design_context`,
  `get_variable_defs`, `get_screenshot`). No `use_figma`, no `generate_figma_design`, no renames.
- **No DRM bypass, no auth bypass, no geo-bypass, no paywall circumvention.** This is a product rule
  enforced in code (see `docs/architecture/SECURITY.md`).
- **No arbitrary shell execution from the UI.** All privileged work goes through typed Tauri commands.
- **Downloads never run on the UI thread.**
- **Builds are unsigned and private.** No Apple Developer Program, no notarization, no Authenticode, no Xcode
  (ADR-011). Never add signing or certificate steps without superseding ADR-009 and ADR-011.
- **Windows artifacts are built in CI.** Tauri cannot cross-compile from macOS (ADR-012). Never attempt a local
  Windows build or add a Windows VM dependency.
- Update `docs/PROJECT_STATUS.md` and `docs/CHANGELOG.md` at the end of every completed milestone.

## Distribution targets

| Platform      | Artifact      | Command                           | Host                            |
| ------------- | ------------- | --------------------------------- | ------------------------------- |
| macOS (arm64) | `.dmg`        | `cargo tauri build --bundles dmg` | this machine (CLT only)         |
| Windows (x64) | `.exe` (NSIS) | `pnpm tauri build --bundles nsis` | GitHub Actions `windows-latest` |

Full Xcode is **not** installed and is **not** required: Command Line Tools provide the macOS SDK, `codesign`,
`notarytool`, `stapler`, and `hdiutil`.

## Commands

```sh
./scripts/setup-dev.sh   # verify toolchain (never installs)
./scripts/dev.sh         # desktop app for manual testing (+ HMR); --web for a browser
./scripts/build-engine.sh # build + stage the Python sidecar (required before a release bundle)
pnpm install             # JS deps
pnpm tauri dev           # desktop app with HMR (no preflight checks)
pnpm test                # vitest
pnpm lint                # eslint
pnpm typecheck           # tsc --noEmit
pnpm build               # typecheck + Vite production build
engine/.venv/bin/python -m pytest engine/tests   # engine tests
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

The Python engine lives in `engine/` (`vydexio_engine` package + `tests/`). `cargo` gates work before it is built
because `src-tauri/engine-dist/.gitkeep` keeps Tauri's `bundle.resources` path valid; a **release bundle** needs
`./scripts/build-engine.sh` first (Windows CI builds it via `python engine/build/build.py`). See ADR-014.
