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

The result surface replaces the input area's lower half; the input stays visible so the user can analyze another link
without navigating away.

## D. Components

See `COMPONENTS.md`: `UrlAnalyzer`, `SourceSummary`, `VideoFormatList`, `AudioConversionList`, `AnalyzeStates`.
Shared: `Input`, `Button`, `Badge`, `MediaThumb`, `EmptyState`.

## E. Data

```ts
type AnalyzeState =
  | { kind: "idle" }
  | { kind: "analyzing"; url: string; startedAt: number }
  | { kind: "ready"; result: Extract<AnalyzeResult, { state: "ok" }> }
  | { kind: "restricted"; reason: "drm" | "auth" | "geo" | "paywall" }
  | { kind: "unavailable" }
  | { kind: "unsupported" }
  | { kind: "error"; error: AppError };
```

`AnalyzeResult`, `MediaFormat`, `AudioTarget` are defined in `INTEGRATION_CONTRACTS.md` §2.

Rules:
- Format sizes marked `estimateOnly` must render as "~" and never as exact.
- `hasAudio: false` formats require a visible "no audio" note before download.
- Audio targets carry a `note` when conversion is lossy-to-lossy; it must be shown.

## F. Interactions

Detail in `INTERACTIONS.md`. Core loop: paste → analyze (cancellable) → choose format/target → Start download →
navigate to Queue with the new job highlighted.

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
| `analyze_url` | Probe metadata (timeout 120s, cancellable) |
| `start_download` | Create job from chosen format or audio target |
| `list_queue` | Confirm job created before navigating |

Events: none required on this page; downloading is observed in Queue.

Security: validation is authoritative in Rust; the page's scheme check is UX only. A `restricted` result must never
offer a "try anyway" affordance.

## I. Testing

- Unit: format label formatting, estimate markers, audio note mapping, state reducer.
- Component: all six result states, submitting state, long-title truncation.
- Integration: analyze → start → job appears in queue; cancel analysis kills the request.
- E2E: paste a direct MP4 → video options → download → queue shows progress.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: all six designed states reachable; no state can start a download without an
explicit format/target choice; restricted links expose no bypass path; cancellation leaves no orphan request.
