# 03 · Download Queue — Components

## Page-specific

### `QueueToolbar`
- **Figma:** `3:2636` + `3:2646`
- **Props:** `{ activeCount; waitingCount; filter; onFilterChange; onPauseAll; onResumeAll; onClearCompleted }`
- **Rules:** counts are singular/plural correct; bulk menu items disabled when inapplicable; "Clear completed"
  shows how many will be removed.

### `QueueList`
- **Props:** `{ jobs: DownloadJob[]; filter; onAction(job, action) }`
- **Rules:** virtualization only above 50 rows; stable keys = job id; preserves scroll on update.

### `QueueRow`
- **Figma:** row inside `3:2657`
- **Props:**
  ```ts
  interface QueueRowProps {
    job: DownloadJob;
    onPause: () => void; onResume: () => void; onCancel: () => void;
    onRetry: () => void; onOpen: () => void; onReveal: () => void;
  }
  ```
- **Layout:** 56–72px row; thumb 96×54; title 2-line clamp; meta line (source · format · size); right cluster
  (progress + percent + speed/ETA) and actions.
- **Rules:** action set is derived from `status`, never from a boolean soup. Cancel is always available while
  non-terminal. Open/reveal only when `filePath` exists.

### `QueueEmpty`
- **Not designed.** Must provide: icon, one line ("Nothing in the queue"), primary "New download" CTA.
  Track as a design gap; implement with shared `EmptyState`.

### `QueueProgress`
- Thin wrapper over `ProgressBar` that adds percent/speed/ETA formatting and the paused/indeterminate variants.

## Shared components used

`Badge` (6 statuses), `ProgressBar`, `MediaThumb`, `IconButton`, `Button`, `FileActionsMenu`,
`ConfirmCancelDownload` dialog, `Toast`.

## Action map

| Status | Actions |
|---|---|
| waiting | Cancel |
| active | Pause, Cancel |
| pausing | — (disabled until confirmed) |
| paused | Resume (or "Restart" if not resumable), Cancel |
| converting | Cancel |
| completed | Open, Reveal, Clear |
| failed | Retry, View reason, Cancel/Remove |
| canceled | Retry, Remove |
| interrupted | Retry, Remove |

## Composition

```
DownloadQueuePage
├── QueueToolbar (filters + bulk)
├── QueueList
│   └── QueueRow × n
│        ├── MediaThumb
│        ├── title/meta
│        ├── QueueProgress
│        └── actions (IconButton | FileActionsMenu)
└── QueueEmpty (when filtered empty)
```

## Constraints

- No inline editing of title/format in the queue.
- No reordering by drag in MVP (priority is FIFO; documented as a future feature).
- No per-row settings that duplicate Settings.
