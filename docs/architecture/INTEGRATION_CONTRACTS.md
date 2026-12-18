# Integration Contracts

Three contracts: **UI ↔ Rust** (Tauri commands + events), **Rust ↔ Engine** (JSON-RPC over stdio),
**Rust ↔ SQLite** (repository functions). Types here are normative; if code and this file disagree, the file wins
until it is deliberately revised.

## 1. UI ↔ Rust: Tauri commands

All commands are `async`, take a single serializable argument object, and return `Result<T, AppError>`.

The renderer wraps that object under `args`: `invoke(command, { args })`, and passes `undefined` for no-argument
commands. `src/lib/ipc.ts` is the only call site, so the convention is enforced in one place.

| Command | Args | Returns |
|---|---|---|
| `app_bootstrap` | — | `BootstrapPayload` |
| `analyze_url` | `{ url: string }` | `AnalyzeResult` |
| `start_download` | `{ url, formatId?, mediaKind, outputName?, convertTo? }` | `DownloadJob` |
| `pause_download` | `{ id: string }` | `DownloadJob` |
| `resume_download` | `{ id: string }` | `DownloadJob` |
| `cancel_download` | `{ id: string }` | `DownloadJob` |
| `retry_download` | `{ id: string }` | `DownloadJob` |
| `clear_queue` | `{ scope: "completed" \| "all_terminal" }` | `{ removed: number }` |
| `remove_download` | `{ id: string }` | `{ ok: true }` |
| `list_queue` | — | `DownloadJob[]` |
| `list_history` | `{ query?, kind?, outcome?, sort?, cursor?, limit? }` | `Page<HistoryEntry>` |
| `remove_history_entry` | `{ id: string }` | `{ ok: true }` |
| `clear_history` | — | `{ removed: number }` |
| `list_library` | `{ query?, kind?, sort?, view?, cursor?, limit? }` | `Page<LibraryItem>` |
| `library_refresh` | — | `{ scanned: number, missing: number }` |
| `delete_library_file` | `{ id: string }` | `{ ok: true }` |
| `reveal_in_folder` | `{ path: string }` | `{ ok: true }` |
| `open_file` | `{ path: string }` | `{ ok: true }` |
| `get_settings` | — | `Settings` |
| `update_settings` | `{ patch: Partial<Settings> }` | `Settings` |
| `choose_download_folder` | — | `Settings` |
| `clear_temp_files` | — | `{ bytesFreed: number }` |
| `get_storage_stats` | — | `StorageStats` |
| `get_entitlement` | — | `Entitlement` |
| `get_app_info` | — | `AppInfo` |
| `check_for_updates` | — | `{ available: boolean, version?: string }` |

`path`-accepting commands (`reveal_in_folder`, `open_file`) validate containment and provenance: the path must
correspond to a row returned by `library`/`history`, or be inside the approved download root.

## 2. Shared TypeScript types

```ts
export type MediaKind = "video" | "audio";
export type DownloadStatus =
  | "waiting" | "active" | "pausing" | "paused" | "canceling" | "canceled"
  | "converting" | "completed" | "failed" | "interrupted";

export interface AppError {
  code: ErrorCode;
  message: string;        // user-safe, already localized-ready
  detail?: string;        // redacted, debug only
  retryable: boolean;
}

export type ErrorCode =
  | "E_INVALID_URL" | "E_UNSUPPORTED_SCHEME" | "E_BLOCKED_HOST"
  | "E_DRM" | "E_AUTH_REQUIRED" | "E_GEO_BLOCKED" | "E_PAYWALL"
  | "E_NOT_FOUND" | "E_NO_FORMATS" | "E_NETWORK" | "E_TIMEOUT" | "E_RATE_LIMITED"
  | "E_PERMISSION" | "E_PATH_INVALID" | "E_DISK_FULL" | "E_IO"
  | "E_FFMPEG" | "E_CANCELED" | "E_ENGINE_UNAVAILABLE" | "E_ENGINE_CRASH" | "E_INTERNAL";

export interface DownloadStats {
  total: number;              // history rows
  completed: number;          // history rows with outcome "completed"
  active: number;             // downloads not completed/failed/canceled
}

export interface BootstrapPayload {
  appVersion: string;
  engine: "ready" | "unavailable";
  settings: Settings;
  entitlement: Entitlement;
  queue: DownloadJob[];
  storage: StorageStats;
  stats: DownloadStats;       // one SQL aggregate; never counted in the renderer
  firstRun: boolean;          // no history rows AND no library rows
}

export interface MediaFormat {
  id: string;
  label: string;              // "1080p · MP4 · H.264"
  container: string;
  width?: number; height?: number;
  fps?: number;
  bitrateKbps?: number;
  sizeBytes?: number;
  hasAudio: boolean;
  estimateOnly: boolean;      // true when size is derived, not reported
}

export type AnalyzeResult =
  | { state: "ok"; mediaKind: MediaKind; title: string; sourceSite: string;
      durationSec?: number; thumbnailUrl?: string; formats: MediaFormat[];
      audioTargets: AudioTarget[]; canonicalUrl: string }
  | { state: "restricted"; reason: "drm" | "auth" | "geo" | "paywall"; sourceSite?: string }
  | { state: "unavailable"; sourceSite?: string }
  | { state: "unsupported"; sourceSite?: string };

export interface AudioTarget {
  id: string;                 // "m4a-256" | "mp3-320" | "opus-160" | "flac"
  label: string;              // "M4A · 256 kbps · compressed"
  container: string;
  codec: string;
  bitrateKbps?: number;       // undefined for lossless
  note?: string;              // "lossy → lossy re-encode"
}

export interface DownloadJob {
  id: string;
  title: string;
  sourceUrl: string;
  sourceSite?: string;
  mediaKind: MediaKind;
  formatId?: string;
  qualityLabel?: string;
  container?: string;
  status: DownloadStatus;
  progress: number;           // 0..1
  speedBps?: number;
  etaSec?: number;
  downloadedBytes?: number;
  totalBytes?: number;
  filePath?: string;
  errorCode?: ErrorCode;
  errorMessage?: string;
  attempt: number;
  isResumable: boolean;
  createdAt: number;
  completedAt?: number;
}

export interface HistoryEntry {
  id: string; title: string; sourceUrl: string; sourceSite?: string;
  mediaKind: MediaKind; qualityLabel?: string; container?: string;
  filePath?: string; fileSizeBytes?: number; durationSec?: number;
  outcome: "completed" | "failed" | "canceled" | "restricted";
  errorCode?: ErrorCode; occurredAt: number;
}

export interface LibraryItem {
  id: string; path: string; title: string;
  mediaKind: MediaKind | "image" | "other";
  container?: string; sizeBytes?: number; durationSec?: number;
  width?: number; height?: number; thumbnailPath?: string;
  addedAt: number; missing: boolean;
}

export interface Page<T> { items: T[]; nextCursor?: string; total: number }

export interface Settings {
  theme: "dark" | "light" | "system";
  downloadFolder: string;
  concurrency: 1 | 2 | 3 | 4;
  defaultVideoQuality: "best" | "1080p" | "720p" | "ask";
  defaultAudioFormat: "m4a" | "mp3" | "opus" | "flac" | "ask";
  keepTempFiles: boolean;
  autoIndexLibrary: boolean;
  notifications: boolean;
  checkUpdates: boolean;
}

export interface StorageStats {
  downloadFolderBytes: number;
  libraryBytes: number;
  tempBytes: number;
  freeDiskBytes: number;
  fileCount: number;
}

export interface Entitlement {
  plan: "free" | "pro";
  status: "local" | "active" | "expired";
  features: { maxConcurrent: number; audioConversion: boolean; bulkActions: boolean };
}

export interface AppInfo { version: string; os: string; arch: string; engineVersion?: string }
```

## 3. Events (Rust → UI)

| Event | Payload | Throttle |
|---|---|---|
| `download:progress` | `{ id, progress, speedBps, etaSec, downloadedBytes, totalBytes }` | ≤4/s per job |
| `download:updated` | `DownloadJob` (state change) | immediate |
| `download:completed` | `{ id, filePath, sizeBytes, libraryItem?: LibraryItem }` | immediate |
| `download:failed` | `{ id, error: AppError }` | immediate |
| `queue:changed` | `{ active: number, waiting: number }` | debounce 200 ms |
| `library:changed` | `{ scanned: number, missing: number }` | debounce 500 ms |
| `settings:changed` | `Partial<Settings>` | immediate |
| `engine:status` | `{ state: "ready" \| "unavailable" \| "restarting", version?: string }` | immediate |
| `update:available` | `{ version: string, notes?: string }` | once/session |

The UI subscribes once at the shell level; page components read from TanStack Query and never subscribe directly.

## 4. Rust ↔ Engine: JSON-RPC 2.0 over stdio

**Framing:** one JSON object per line, UTF-8, `\n` terminated. stdout carries protocol frames only; all logging is stderr.
**Handshake:** Rust sets `VYDEXIO_ENGINE_TOKEN` (32 random bytes, hex) and `VYDEXIO_PROTOCOL=1`.
The engine's first frame must be:

```json
{"jsonrpc":"2.0","method":"ready","params":{"token":"<echo>","engineVersion":"0.1.0","protocol":1}}
```

Rust rejects (and kills) the engine on token mismatch, protocol mismatch, or no `ready` within 5 s.

### Methods (complete allowlist — no generic passthrough)

| Method | Params | Result |
|---|---|---|
| `probe` | `{ url, requestId }` | `AnalyzeResult` union (see §2), plus `canonicalUrl` |
| `download` | `{ jobId, url, outputDir, tempDir, outputName, formatId?, convertTo?, resume?, mediaKind? }` | `{ accepted: true }` (completion arrives as a notification) |
| `cancel` | `{ jobId, deletePartial: boolean }` | `{ canceled: true }` |
| `convert` | `{ jobId, inputPath, target, outputDir }` | `{ accepted: true }` |
| `thumbnail` | `{ jobId, inputPath, outputPath, atSec? }` | `{ path }` |
| `shutdown` | `{}` | `{ ok: true }` |

`probe` returns the same discriminated union the UI consumes (`state: "ok" | "restricted" | "unavailable" |
"unsupported"`), so refusals are data rather than thrown errors. `restricted` carries
`reason: "drm" | "auth" | "geo" | "paywall"`.

`download` accepts `outputDir` and `tempDir` as absolute, existing directories. The engine stages into a hidden
`.vydexio-<jobId>` directory inside `outputDir` (yt-dlp writes `media.%(ext)s` there), fsyncs the payload, and only
then renames it to the collision-free `outputName`. A cancel or failure removes the staging directory unless
`deletePartial` is false. `formatId` is passed to yt-dlp as `-f` when present; for a video download the selector also
prefers that format when it carries audio, otherwise merges it with the best audio and falls back to a complete `best`
file. `convertTo` selects the audio target (`m4a`, `mp3`, `opus`, `flac`) and triggers the FFmpeg conversion step.
`mediaKind` decides whether the video audio-merge selector applies.

Unknown methods are rejected with `-32601`; unknown params are rejected with `-32602`, not ignored.

### Errors

JSON-RPC errors carry a stable, user-safe payload in `error.data`; Rust maps `data.code` to `ErrorCode` and never
parses yt-dlp output:

```json
{"jsonrpc":"2.0","id":"…","error":{"code":-32603,"message":"raw",
  "data":{"code":"E_DRM","message":"This source restricts downloads with DRM.","retryable":false,"detail":"…"}}}
```

`detail` is debug-only and redacted before it reaches the UI. Unknown `data.code` values fall back to
`E_INTERNAL`; a missing `data` object also maps to `E_INTERNAL` with `retryable: true`.

### Notifications (engine → Rust)

```json
{"jsonrpc":"2.0","method":"job.progress","params":{"jobId":"…","percent":41.2,"speedBps":7340032,"etaSec":52,"downloadedBytes":312000000,"totalBytes":757000000}}
{"jsonrpc":"2.0","method":"job.completed","params":{"jobId":"…","path":"/Users/…/file.mp4","sizeBytes":757000123,"container":"mp4"}}
{"jsonrpc":"2.0","method":"job.failed","params":{"jobId":"…","code":"E_NETWORK","message":"Connection reset","retryable":true}}
{"jsonrpc":"2.0","method":"job.state","params":{"jobId":"…","state":"paused","resumable":true}}
{"jsonrpc":"2.0","method":"log","params":{"level":"warn","message":"…"}}
```

### Rules

- Unknown methods are rejected with `-32601`; unknown params are rejected, not ignored.
- Every request carries a UUID `id`; responses match by `id`; a missing response after 120 s (probe) / 30 s
  (control) marks the engine unhealthy and triggers a restart. The handshake has its own 5 s deadline.
- One reader thread owns stdout: a slow probe never starves progress notifications from an active download.
  Requests are dispatched concurrently; notifications are written from worker threads under a write lock.
- A completed path is re-validated against the configured download folder before Rust trusts it; an out-of-root
  completion fails the job with `E_PATH_INVALID`.
- The engine never decides policy. It may *report* refusal reasons; Rust maps them to codes and UI copy.
- The engine must never write outside `outputDir`/`tempDir`, and must sanitize names even though Rust already did.
- On startup Rust removes only engine-owned leftovers: `.vydexio-<jobId>` staging directories and legacy
  `.jobId.part` / `.jobId.converted.ext` files. User files are never deleted by that scan.

## 5. Rust ↔ SQLite

Repository functions, one module per aggregate: `downloads::insert/update_status/list/clear`,
`history::append/list/remove/clear`, `library::upsert/list/mark_missing/remove`,
`events::append/prune`.

Rules: parameterized statements only; no string interpolation of identifiers; every list query paginated by
`(sort_key, id)` cursor, never `OFFSET` for user-visible paging; all writes inside a transaction when they span
more than one table (e.g. complete → history + library).

## 6. Contract-change protocol

1. Update this file.
2. Update `src/types/ipc.ts` and the matching Rust structs together.
3. Update the affected page spec's **Integration** section.
4. Add a line to `CHANGELOG.md`.
Breaking a contract without all four steps is a review failure.
