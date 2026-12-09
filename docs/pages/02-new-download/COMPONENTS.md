# 02 · New Download — Components

## Page-specific

### `UrlAnalyzer`
- **Figma:** `3:1522`
- **Props:**
  ```ts
  interface UrlAnalyzerProps {
    state: AnalyzeState;
    initialUrl?: string;
    onAnalyze: (url: string) => void;
    onCancel: () => void;
    onPickFormat: (formatId: string) => void;
    onPickAudio: (targetId: string) => void;
    onSubmit: () => void;
    onReset: () => void;
  }
  ```
- **Responsibilities:** URL field, paste, analyze/cancel toggle, input locking during analysis.
- **Not responsible for:** probing, validation authority, navigation.

### `SourceSummary`
- **Figma:** inside `3:3467` / `3:4154` (thumb + title + duration + site)
- **Props:** `{ title, sourceSite, durationSec?, thumbnailUrl?, canonicalUrl }`
- **Rules:** thumbnail 16:9; title clamps to 2 lines with a `title` attribute; site shown without full URL path.

### `VideoFormatList`
- **Figma:** `3:3467`
- **Props:** `{ formats: MediaFormat[]; selectedId?: string; onSelect; onStart; submitting }`
- **Rules:** recommended row (best ≤1080p with audio) marked once; rows show resolution, container, fps, bitrate,
  size or `~size`; audio-less formats show a warning chip; sort best-first; keyboard navigable radio group.

### `AudioConversionList`
- **Figma:** `3:4154`
- **Props:** `{ targets: AudioTarget[]; selectedId?: string; onSelect; onStart; submitting; sourceCodec? }`
- **Rules:** bitrate and codec visible; lossy→lossy shows `note`; "keep original audio" appears first when available.

### `AnalyzeStates`
- **Figma:** `3:3640`, `3:3767`, `3:3896`, `3:4025`
- **Props:** `{ state: "analyzing" | "unsupported" | "unavailable" | "restricted"; reason?; onRetry?; onReset }`
- **Rules:** `unavailable` offers Retry; `unsupported` and `restricted` do not. No bypass affordance, ever.

## Shared components used

| Component | Role |
|---|---|
| `Input` | URL field with focused/error states |
| `Button` | Analyze (Primary), Cancel (Secondary), Start (Primary + loading) |
| `Badge` | Format chips, "no audio", "estimated size" |
| `MediaThumb` | Source preview |
| `MediaRow` | Format rows (shared row primitive, slot-driven) |
| `ProgressBar` | Indeterminate analysis bar |
| `EmptyState` | Unsupported/unavailable bodies (shared) |

## Composition

```
NewDownloadPage
├── UrlAnalyzer
├── AnalyzeStates (when not ready)
└── ResultPanel (when ready)
    ├── SourceSummary
    ├── VideoFormatList | AudioConversionList
    └── StartDownloadFooter (sticky, shows selection + Start)
```

## Constraints

- One `ResultPanel` at a time; the video/audio switch is a tab, not two stacked lists.
- No modal for analysis results — the designed states are inline.
- The Start button must be disabled until a selection exists, and must show a loading state during submission.
