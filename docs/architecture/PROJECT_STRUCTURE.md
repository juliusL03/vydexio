# Project Structure

Single-package Tauri app (not a monorepo). The Python engine is a sibling directory because it is packaged
separately and must stay independently testable.

```
vydexio/
├── AGENTS.md                     # agent entry point
├── README.md                     # human quick start (created at Milestone 1)
├── package.json                  # single root package (UI + tauri CLI scripts)
├── pnpm-lock.yaml
├── tsconfig.json                 # strict, path aliases @/*
├── vite.config.ts
├── index.html
├── opencode.json                 # MCP config (figma) — no secrets
│
├── src/                          # React application
│   ├── main.tsx
│   ├── App.tsx                   # router + providers
│   ├── styles/
│   │   ├── tokens.css            # @theme — Figma variables, single source
│   │   └── global.css            # resets, base elements, scrollbars, focus rings
│   ├── routes/                   # one folder per screen (mirrors docs/pages)
│   │   ├── overview/
│   │   ├── new-download/
│   │   ├── download-queue/
│   │   ├── download-history/
│   │   ├── media-library/
│   │   ├── settings/
│   │   ├── account-license/
│   │   └── future-pricing/
│   ├── components/
│   │   ├── shell/                # AppShell, Sidebar, WindowHeader, StatusBar
│   │   ├── ui/                   # Button, Input, Badge, Dialog, Menu, Toast, Tooltip…
│   │   ├── media/                # MediaThumb, MediaRow, MediaCard, ProgressBar
│   │   └── feedback/             # EmptyState, ErrorState, Skeleton, Spinner
│   ├── lib/
│   │   ├── ipc/                  # typed wrappers around invoke(), one file per domain
│   │   ├── events/               # useDownloadEvents() — event → query invalidation
│   │   ├── format.ts             # bytes, duration, dates
│   │   └── validation.ts         # client-side URL sanity checks (never authoritative)
│   ├── stores/                   # Zustand: ui, selection, dialogs
│   ├── types/                    # IPC types mirroring INTEGRATION_CONTRACTS.md
│   └── test/                     # setup, fixtures, MSW-like ipc mock
│
├── src-tauri/
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── capabilities/
│   │   └── default.json          # allowlist; no shell, scoped fs
│   ├── binaries/                 # engine + ffmpeg sidecars (gitignored, built by script)
│   ├── icons/
│   └── src/
│       ├── main.rs               # builder, plugin registration, window setup
│       ├── lib.rs                # run(), state wiring
│       ├── commands/             # thin, one module per domain
│       │   ├── media.rs          # analyze, probe_file
│       │   ├── downloads.rs      # start/pause/resume/cancel/retry/clear
│       │   ├── history.rs
│       │   ├── library.rs
│       │   ├── settings.rs
│       │   ├── system.rs         # folder picker, reveal, open, storage stats
│       │   └── account.rs        # entitlement read-only surface
│       ├── domain/
│       │   ├── job.rs            # state machine + transitions
│       │   ├── queue.rs          # semaphore, ordering, retries
│       │   └── path.rs           # sanitize, containment, atomic temp
│       ├── engine/
│       │   ├── process.rs        # spawn, handshake, heartbeat, kill
│       │   ├── protocol.rs       # NDJSON framing, request/response types
│       │   └── client.rs         # typed method calls
│       ├── db/
│       │   ├── mod.rs            # connection pool (single writer), pragmas
│       │   ├── migrations/       # 0001_init.sql, …
│       │   └── repos/            # downloads, history, library, settings
│       └── security/
│           ├── url.rs            # scheme allowlist, SSRF guards
│           └── errors.rs         # AppError → stable error codes
│
├── engine/                       # Python sidecar
│   ├── pyproject.toml            # pinned deps: yt-dlp, (pytest)
│   ├── requirements.lock
│   ├── vydexio_engine/
│   │   ├── __main__.py           # JSON-RPC loop (stdin/stdout), stderr logging
│   │   ├── protocol.py           # framing, validation, error mapping
│   │   ├── handshake.py          # env token + version check
│   │   ├── probe.py              # metadata + format normalization
│   │   ├── downloader.py         # yt-dlp invocation, progress, cancel
│   │   ├── convert.py            # FFmpeg audio extraction / remux
│   │   ├── policy.py             # refusal rules (DRM/auth/geo), URL guards
│   │   └── paths.py              # filename sanitize, collision policy
│   ├── tests/
│   └── build/pyinstaller.spec    # one-folder, per-arch
│
├── scripts/
│   ├── setup-dev.sh              # toolchain checks (rust, node, python, ffmpeg)
│   ├── build-engine.sh           # PyInstaller → src-tauri/binaries/<triple>
│   ├── fetch-ffmpeg.sh           # pinned LGPL build per target
│   └── verify-tokens.ts          # DESIGN_TOKENS.md ↔ tokens.css drift check
│
├── assets/
│   ├── brand/                    # wordmark, app icon sources
│   └── icons/                    # 20 outline icons exported from Figma
│
└── docs/                         # see docs/README.md
```

## Naming conventions

- Routes: kebab-case folders matching the doc folder names (`new-download` ↔ `02-new-download`).
- Rust: `snake_case` modules, commands named `verb_noun` (`start_download`).
- TS IPC wrappers mirror command names exactly, so a grep crosses the boundary.
- Figma node IDs are recorded in component doc comments only where they prevent ambiguity; never in class names.

## Boundaries worth enforcing in review

- `src/routes/**` may import `components/**`, `lib/**`, `stores/**` — never `src-tauri` internals.
- `src/components/ui/**` may not import route code or IPC.
- `engine/**` may not import `src/` and must not contain product-copy strings.
- `src-tauri/src/commands/**` stay thin: validate → call domain/service → map error. No SQL, no process work.
