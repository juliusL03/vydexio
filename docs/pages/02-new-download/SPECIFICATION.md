# 02 · New Download — Specification

## A. Purpose

The core value screen. The user pastes a media URL, Vydexio inspects it, and the user chooses exactly what to
download — a video format, or an audio conversion target. Every failure is explained truthfully rather than retried
blindly.

Users: anyone downloading a file. Power users arrive here repeatedly; first-time users arrive from Overview's quick paste.

Problem solved: opaque download sites give no format information, no size/quality trade-off, and no reason for failure.

## B. Figma reference

- Page: `PAGE 03 — Main Application`
- Frame: `New Download — Analyze` — node `3:1348` (1440×960)
- Result states (`PAGE 04`):
  - Video options: `3:3467` · Audio conversion: `3:4154`
  - Analyzing: `3:3640` · Unsupported: `3:3767` · Unavailable: `3:3896` · Restricted: `3:4025`
- Prototype: `URL pasted` `3:8081`, `Media preview` `3:5991`, `Audio options` `3:6088`

## C. Layout

| Region | Content |
|---|---|
| Shell | Standard sidebar + header + status bar |
| `Analyzer introduction` `3:1519` | Headline + explanation of what is supported |
| `Analyze a direct media link` `3:1522` | URL input, Paste, Analyze, cancel while running |
| Result surface | Video format table **or** audio conversion list, with source summary (thumb, title, duration, site) |
| `Supported media types` `3:1540` | Guidance: direct MP4/WebM/MP3 links, permitted sources, no DRM |

The result surface replaces the idle analyzer entirely; the ready state offers a secondary **Analyze another link**
action that returns to the idle card with the URL preserved.

## D. Components

See `COMPONENTS.md`: `UrlAnalyzer`, `PageIntro`/`AnalyzingPanel`/`FailurePanel`, `SourceSummary`, `FormatPicker`,
`VideoFormatList`, `AudioConversionList`, `SaveToDevice`, plus the pure `newDownloadReducer`.
Shared: `Input`, `Button`, `Icon`, `MediaThumb`, `Toast`.

## E. Data

```ts
type NewDownloadState = {
  url: string;
  inputError: string | null;
  phase: "idle" | "analyzing" | "ready" | "restricted" | "unavailable" | "unsupported" | "error";
  requestId: number;
  ready: ReadyState | null;   // result, tab, selectedFormatId, selectedAudioId, submitting, submitError
  failure: AnalyzeFailure | null; // kind, optional reason, optional AppError
};
```

`AnalyzeResult`, `MediaFormat`, `AudioTarget` are defined in `INTEGRATION_CONTRACTS.md` §2. The reducer is the single
source of truth for selection rules; components receive values and emit actions.

Rules:
- Format sizes marked `estimateOnly` must render as "~" and never as exact.
- `hasAudio: false` formats are labeled "Audio added": the engine merges the best available audio on download.
- Audio targets carry a `note` when conversion is lossy-to-lossy; it must be shown.
- A resolution is applied only when its `requestId` still matches the current request (cancel/unmount invalidation).
- An empty format **and** audio list is treated as `unsupported`.

## F. Interactions

Detail in `INTERACTIONS.md`. Core loop: paste → analyze (cancellable) → choose format/target → Start download →
navigate to `/queue?job=<id>` (the Queue page consumes the highlight in Sprint 9). `Cmd/Ctrl+V` outside an input
pastes into the URL field; `Esc` cancels an analysis.

## G. States

| State | Figma | Notes |
|---|---|---|
| Idle | `3:1348` | Empty input, supported-types guidance |
| URL pasted | `3:8081` | Analyze enabled, source not yet resolved |
| Analyzing | `3:3640` | Indeterminate progress + Cancel; input locked |
| Ready — video | `3:3467` | Format list, recommended format marked |
| Ready — audio | `3:4154` | Audio targets with bitrate/codec notes |
| Unsupported | `3:3767` | No retry; guidance on what is supported |
| Unavailable | `3:3896` | Retry allowed (transient) |
| Restricted | `3:4025` | No retry; explains permission/source restriction |
| Network error | not designed | Inline error + Retry, retryable only |
| Submitting | not designed | Start button shows loading; prevents double submit |

## H. Integration

| Call | Use |
|---|---|
| `analyze_url` | Validate + probe metadata (timeout 120s, cancellable). Until Sprint 8 returns `E_ENGINE_UNAVAILABLE` |
| `start_download` | Insert one `waiting` job from the chosen `formatId`/`convertTo` + `outputName`; no engine yet |
| `list_queue` | Read the queue (bootstrap returns it; the page itself does not re-list before navigating) |
| `choose_download_folder` | Native folder picker; persists `settings.downloadFolder` and returns the saved settings |

Events: none required on this page; downloading is observed in Queue.

Security: validation is authoritative in Rust (`url_policy.rs`: scheme, credentials, blocked hosts); the page's scheme
check is UX only. A `restricted` result must never offer a "try anyway" affordance.

## I. Testing

- Unit: format label formatting, estimate markers, audio note mapping, state reducer, recommendation, output filename.
- Component: idle, analyzing (+cancel), ready (video/audio tabs), unsupported, unavailable, restricted, network error,
  submitting, output name, folder from bootstrap.
- Integration: analyze → start → job appears in the queue (in-memory fixture); cancel invalidates the request.
- E2E: paste a direct MP4 → video options → download → queue shows progress. **Deferred** to the Sprint 15 harness.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: all six designed states reachable; no state can start a download without an
explicit format/target choice; restricted links expose no bypass path; cancellation leaves no orphan request.

## K. Implementation notes (Sprint 7)

Delivered: `src/routes/new-download/` (`index.tsx`, `reducer.ts`, `UrlAnalyzer`, `AnalyzeStates`, `SourceSummary`,
`FormatPicker`, `VideoFormatList`, `AudioConversionList`, `SaveToDevice`) with 36 tests (22 reducer, 14 route).
Rust: `url_policy.rs`, `models.rs` analysis/start args, `db::insert_download`/`list_queue`, `settings::save`,
`commands::analyze_url|start_download|list_queue|choose_download_folder`.

Documented deviations (full list in `ACCEPTANCE_CRITERIA.md`):

- Desktop analysis returns `E_ENGINE_UNAVAILABLE` until Sprint 8; fixtures (`?analyze=video|audio|restricted|
  unavailable|unsupported|error|slow`, optional `?analyzeDelay=ms`) drive every state in browser and tests.
- The Figma “selected format + QUALITY” pair is one radio list because `start_download` takes a single `formatId`.
- Audio targets are inferred from the contract; the design only draws the MP3 target.
- The ready state adds an “Analyze another link” action (the designed frame has no input).
- Output filename is displayed read-only and sent as `outputName`; `start_download` creates a `waiting` row and moves
  no bytes until Sprint 8.
- Start failure is inline error + toast, and Download is the retry.
- `?job=` is produced but not yet consumed by Queue (Sprint 9).
