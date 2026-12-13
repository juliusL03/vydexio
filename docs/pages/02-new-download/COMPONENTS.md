# 02 · New Download — Components

## Page-specific

All page components live in `src/routes/new-download/` and are pure: the route owns IPC, navigation and clipboard
toasts. Formatting comes from `src/lib/format.ts`; selection rules live in `reducer.ts`.

### `newDownloadReducer` (`reducer.ts`)
- **Props:** none — a reducer plus helpers.
- **State:** `{ url, inputError, phase, requestId, ready, failure }`; phase is
  `idle | analyzing | ready | restricted | unavailable | unsupported | error`.
- **Responsibilities:** URL validation gate, request-id cancellation guard, result → phase mapping, recommended
  format selection, tab/selection rules, submit blocking (`submitBlocker`), output filename derivation.
- **Rules:** a resolution is applied only when its `requestId` matches the current request; an empty format **and**
  audio list is `unsupported`; recommended = best ≤1080p with audio, falling back rather than returning none.

### `UrlAnalyzer` (`UrlAnalyzer.tsx`)
- **Figma:** introduction `3:1519`, card `3:1522`, support cards `3:1540`.
- **Props:**
  ```ts
  interface UrlAnalyzerProps {
    value: string;
    error: string | null;
    onValueChange: (url: string) => void;
    onAnalyze: (url: string) => void;
  }
  ```
- **Responsibilities:** idle copy, URL field, Paste + clipboard toast, Cmd/Ctrl+V outside inputs, Analyze form submit.
- **Not responsible for:** probing, validation authority, navigation.

### `PageIntro` / `AnalyzingPanel` / `FailurePanel` (`AnalyzeStates.tsx`)
- **Figma:** `3:3640`, `3:3767`, `3:3896`, `3:4025`.
- **`PageIntro`** — shared 28px/600 headline + 14px `Secondary` line.
- **`AnalyzingPanel`** — 40px refresh glyph, 400×6 track with a `vy-analyze-bar` sweep, 128×40 Cancel.
- **`FailurePanel` props:** `{ kind, error?, reason?, onRetry, onReset, onOverview }`.
- **Rules:** `unavailable` and retryable network errors offer Retry; `unsupported`/`restricted` never do. The
  restricted panel uses the shield glyph and states that no bypass exists. `E_ENGINE_UNAVAILABLE` uses the error
  panel with build-specific copy.

### `SourceSummary` (`SourceSummary.tsx`)
- **Figma:** inside `3:3467` / `3:4154`.
- **Props:** `{ result: OkResult; reference: MediaFormat | undefined }`.
- **Rules:** 248×144 preview (`MediaThumb`); overline, 22px title clamped to 2 lines with a `title` attribute;
  `duration · size · resolution` — segments omitted when the engine did not report them; source host only.

### `FormatPicker` (`FormatPicker.tsx`)
- **Figma:** `3:3597`.
- **Props:** `{ ready, onTab, onSelectFormat, onSelectAudio }`.
- **Rules:** 36px Video/Audio tabs render only when both kinds exist; otherwise the single available list renders
  without an empty tab. Tab switch resets that tab to its default selection.

### `VideoFormatList` (`VideoFormatList.tsx`)
- **Figma:** format rows from `3:3467`.
- **Props:** `{ formats, selectedId, onSelect }`.
- **Rules:** native radio group, best-first; recommended row marked once; audio-less rows show a warning chip and a
  warning note under the list; sizes are `~` when `estimateOnly`; long labels wrap.

### `AudioConversionList` (`AudioConversionList.tsx`)
- **Figma:** `3:4154`.
- **Props:** `{ targets, selectedId, durationSec, onSelect }`.
- **Rules:** "keep original audio" sorts first and is marked `No conversion`; codec + bitrate visible; lossy→lossy
  notes are shown in `Warning`; estimated size comes from duration × bitrate (lossless shows "Size varies").

### `SaveToDevice` (`SaveToDevice.tsx`)
- **Figma:** `3:3619`.
- **Props:**
  ```ts
  interface SaveToDeviceProps {
    folderPath: string; changingFolder: boolean; estimatedSize: string; processing: string;
    fileName: string; canSubmit: boolean; submitting: boolean; blocker: string | null;
    submitError: string | null; onChangeLocation: () => void; onSubmit: () => void; onCancel: () => void;
  }
  ```
- **Rules:** folder path truncates with a tooltip; `Change location` calls the native picker; Download is disabled
  whenever `submitBlocker` returns a reason or submission is in flight (single job); errors announce via
  `role="alert"`.

## Shared components used

| Component | Role |
|---|---|
| `Input` | URL field with error state |
| `Button` | Analyze (Primary), Paste/Cancel (Secondary), Download (Primary + loading) |
| `MediaThumb` | Source preview |
| `Icon` | Link, shield, refresh, warning, check symbols |
| `Toast` | Clipboard and folder-picker failures |

`Badge`, `MediaRow`, `ProgressBar` and `EmptyState` are **not** used: the result rows need radio semantics, and the
designed analysis bar is a custom 400×6 sweep rather than the 6px linear progress component.

## Composition

```
NewDownloadPage
├── UrlAnalyzer                         (idle)
├── AnalyzingPanel                      (analyzing)
├── FailurePanel                        (restricted | unavailable | unsupported | error)
└── ready
    ├── PageIntro + "Analyze another link"
    ├── SourceSummary
    ├── FormatPicker
    │   ├── VideoFormatList
    │   └── AudioConversionList
    ├── SaveToDevice
    └── legal footer
```

## Constraints

- One result panel at a time; the video/audio switch is a tab, not two stacked lists.
- No modal for analysis results — the designed states are inline.
- Download must be disabled until a selection exists and must prevent double submission.
- No component holds a second copy of selection rules; `reducer.ts` is the source of truth.
