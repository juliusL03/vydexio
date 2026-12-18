# Data Flow

All flows are typed at the boundary. Every arrow that crosses a process boundary is defined in
`INTEGRATION_CONTRACTS.md`.

## 1. Startup

```
WebView boot → invoke("app_bootstrap")
Rust: open SQLite → migrate → load prefs store → spawn engine → handshake(token, version)
      → reconcile jobs (active/paused → interrupted) → return BootstrapPayload
WebView: hydrate shell, fetch queue/history/library queries, subscribe to events
```

Failure behaviour: engine handshake failure still returns a payload with `engine: "unavailable"`; the UI disables
download actions and shows a recoverable error instead of a blank screen.

## 2. Analyze a link

```
Paste URL → client sanity check (scheme http/https, length)
   → invoke("analyze_url", { url })
Rust security/url.rs: parse → scheme allowlist → reject credentials-in-URL → resolve host → block
   private/loopback/link-local/IPv6 ULA → (optional) blocklist
Rust → engine.request("probe", { url, requestId })
Python policy.py: classify refusal (drm | auth_required | geo_blocked | unsupported)
                else yt-dlp extract (no download) → normalize
Python → { title, sourceSite, durationSec, thumbUrl, mediaKind, formats[], audioTargets[] }
Rust: persist analysis in memory only (not DB until download starts) → return AnalyzeResult
```

The result maps directly onto the designed states: `ok_video` (3:3467), `ok_audio` (3:4154),
`analyzing` (3:3640), `unsupported` (3:3767), `unavailable` (3:3896), `restricted` (3:4025).

## 3. Start a download

```
User picks format → invoke("start_download", { url, formatId, mediaKind, outputName, convertTo? })
Rust domain/queue.rs: create job row (status=waiting) → enqueue
   → when slot free: status=active, emit "download:updated"
Rust → engine.request("download", { jobId, url, formatId, outputDir, tempDir, outputName, convertTo })
Python: yt-dlp subprocess with explicit args (no shell) → writes to <outputDir>/.<jobId>.part
        emits "job.progress" { jobId, percent, speedBps, etaSec, downloadedBytes, totalBytes }
Rust: coalesce → throttle DB writes (≤1/2s) → emit "download:progress"
Python: on completion → verify size → atomic rename to final name → "job.completed" { path, sizeBytes }
Rust: status=completed → insert history row → index into library → emit "download:completed"
      → optionally request thumbnail (ffmpeg: first video stream / audio cover art) → update library row
```

Collision policy: never overwrite silently. Resolve to `name (2).ext`, recorded in the job row.

## 4. Pause / resume / cancel / retry

| Action | Rust | Engine |
|---|---|---|
| Pause | `status=pausing`; persist; emit | kill subprocess, keep `.part` if range-resumable, then `job.paused` |
| Resume | `status=queued` (re-enters queue) | new `download` with `resume: true` → `--continue` |
| Cancel | `status=canceling` | kill subprocess, delete `.part`, `job.canceled` |
| Retry | clone attempt count, `status=waiting` | fresh `download` |
| Clear completed | delete terminal rows from queue view (history keeps them) | — |

Resume is conditional: if the server did not advertise `Accept-Ranges: bytes`, the UI must say the file will
restart, not pretend to resume.

## 5. Audio conversion

```
User picks an audio target in the "Audio conversion" state → start_download with convertTo
Python: download best video/audio source → ffmpeg -i src -vn -c:a <codec> -b:a <bitrate> staged.ext
        → verify staged output is non-empty → atomic rename to out.ext; failures remove staged output
Rust: history row records both source format and output codec/bitrate
```

Failure of conversion must not delete the downloaded source; the job becomes `failed` with a retry path that
skips re-downloading when the source file is intact.

## 6. History

```
invoke("list_history", { query, kind, status, sort, cursor, limit })
Rust: parameterized SQL only; LIKE-escaped search over title + source site + filename
Returns { items[], nextCursor, total }
Mutations: remove_entry (delete row only, never the file), clear_history
```

Deleting a history entry must not delete the library file — these are separate concepts and the confirm dialog
copy states it.

## 7. Library

```
invoke("list_library", { query, kind, sort, view, cursor })
Rust: rows from library_items; `missing` flag computed at scan time
Scan triggers: app start (cheap stat pass), after download, manual refresh
invoke("library_refresh") → stat each path (bounded concurrency) → mark missing/restore
File actions: reveal_in_folder | open_file | delete_file (moves to OS trash, requires confirm)
```

Library is an index, not a source of truth: if a row's path is missing, the row stays visible but disabled and
labelled "missing on disk" rather than being deleted automatically.

## 8. Settings

```
invoke("get_settings") → prefs store merged with DB-derived storage stats
invoke("update_settings", patch) → validate (concurrency 1–4, folder exists & writable, temp policy)
      → persist → emit "settings:changed" → affected queries refetch
invoke("choose_download_folder") → native dialog → validate → persist
invoke("clear_temp_files") → enumerate managed temp dir only → report bytes freed
```

Changing the download folder never moves existing files. The UI must say so in the "Download folder" state (3:1036).

## 9. Account / license (future-ready)

```
invoke("get_entitlement") → { plan: "free", status: "local", features: {...} }
```

MVP returns a static local entitlement. No network call, no token storage. The shape is defined now so payment
work later does not ripple through the UI.

## 10. Update check

`tauri-plugin-updater` on startup (throttled to once/24h) → on availability emit `update:available`, which drives
the designed "Application update available" dialog (3:5014). Signature verification is mandatory; failure fails closed.
