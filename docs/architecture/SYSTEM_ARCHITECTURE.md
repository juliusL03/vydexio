# System Architecture

## Process model

```
┌──────────────────────────────────────────────────────────────┐
│ WebView (React 19 + TS + Tailwind)                           │
│  routes · components · TanStack Query · Zustand              │
│  ▲ invoke(cmd, args)            │ listen("download:progress")│
└──┼──────────────────────────────┼────────────────────────────┘
   │ Tauri IPC (typed, async)     │ events
┌──▼──────────────────────────────▼────────────────────────────┐
│ Rust core (src-tauri)                                        │
│  command layer      → validation, authorization, mapping      │
│  job service        → queue, concurrency, lifecycle           │
│  engine supervisor  → spawn, handshake, restart, shutdown     │
│  persistence        → SQLite (sole writer) + prefs store      │
│  filesystem         → path containment, atomic writes         │
└──┬───────────────────────────────────────────────────────────┘
   │ NDJSON JSON-RPC over stdin/stdout (no ports)
┌──▼───────────────────────────────────────────────────────────┐
│ Python 3.12 engine (PyInstaller sidecar)                     │
│  probe · download worker pool · ffmpeg wrapper · hashing     │
│  stateless: receives job params, emits events, writes files   │
└──┬───────────────────────────────────────────────────────────┘
   │ subprocess (argument arrays only, never a shell string)
┌──▼───────────────────────────────────────────────────────────┐
│ yt-dlp  ·  FFmpeg                                            │
└──────────────────────────────────────────────────────────────┘
```

## Layer responsibilities

| Layer | Owns | Must never |
|---|---|---|
| WebView | Presentation, local UI state, optimistic feedback | Open sockets, touch the filesystem, spawn processes, know Python exists |
| Rust command layer | Input validation, error mapping, capability checks | Contain download logic or call FFmpeg directly |
| Rust job service | Queue order, concurrency, retries, state transitions | Trust engine-reported paths without validating containment |
| Engine supervisor | Spawn/handshake/heartbeat/restart/orphan cleanup | Forward raw engine errors to the UI without mapping |
| Python engine | Probing, downloading, conversion, hashing | Open the database, read app state, make policy decisions |

## Why this split

- **Failure isolation:** a segfaulting or hung engine is restarted without losing the UI or history; the job is
  marked failed with a reason and can be retried.
- **Policy in one place:** every legality and path rule lives in Rust, so the engine cannot be tricked into
  fetching a blocked host even if a future UI bug passes a bad URL.
- **Testability:** the engine takes JSON in and emits JSON out; it runs under `pytest` with no Tauri, no DB.

## Concurrency and scheduling

- One engine process, one persistent JSON-RPC connection, request IDs multiplexed by job ID.
- Rust limits active jobs (default **2**, configurable 1–4) via a semaphore; queued jobs wait in SQLite, so the
  queue survives a crash and restarts in order.
- Engine download workers use threads; each job owns its own `yt-dlp` subprocess so cancellation is a clean kill.
- Progress events are **coalesced in Rust** (max ~4/s per job) before reaching the WebView; the DB is written on
  state changes and at most every 2 s for progress, never per chunk.

## Lifecycle

1. **Startup:** open DB → run migrations → load prefs → spawn engine → handshake (token + version) → reconcile
   jobs marked `active`/`paused` from a previous run (`interrupted`) → window shown.
2. **Shutdown:** stop accepting commands → signal engine `shutdown` → wait ≤3 s → kill → flush DB → exit.
   In-flight downloads are marked `paused`/`interrupted`, never silently deleted.
3. **Crash:** on next launch, orphaned `active` jobs become `interrupted` with a retry affordance; partial files
   are kept only if the source supports resume and the user retries.

## Trust boundaries

| Boundary | Control |
|---|---|
| UI → Rust | Typed commands; no dynamic dispatch by string; size/rate limits |
| Rust → engine | Spawned binary with fixed path; env token echoed in handshake; method allowlist; schema-validated params |
| Engine → network | Only `http(s)`; host resolution checked against private ranges in Rust before dispatch |
| Engine → filesystem | Writes only inside the user-approved download root + managed temp dir |
| App → OS | Minimal capabilities; no shell plugin; dialog-scoped filesystem access |

## Deployment shape

Single Tauri bundle per target containing: the WebView assets, the Rust binary, the Python engine
(`externalBin`, arch-suffixed), and the FFmpeg binary. No installer scripts download anything at install time.
Updates are signed by the Tauri updater key; the private key never lives in the repo.
