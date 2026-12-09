# 03 · Download Queue — Interactions

| Element | Trigger | Behavior | Notes |
|---|---|---|---|
| Filter tab | click | Filters the list client-side from the current snapshot | No refetch; counts stay global |
| Pause | row action | `pause_download`; row → `pausing` → `paused` | No confirm |
| Resume | row action | `resume_download` if `isResumable`, else "Restart download" | Copy differs honestly |
| Cancel | row action | Opens `ConfirmCancelDownload` `3:4907`; primary action = keep downloading | Confirm states partial data is deleted |
| Confirm cancel | dialog primary? | No — secondary "Cancel download" is destructive styling (`Danger`) | Focus defaults to "Keep downloading" |
| Retry | row action | `retry_download`; attempt increments; row → waiting | No confirm |
| Open file | row action / click when completed | `open_file` | Disabled if path missing |
| Reveal | row action | `reveal_in_folder` | Failure → toast |
| Clear completed | toolbar menu | `clear_queue({scope:"completed"})`; toast with count | Does not touch history |
| Pause all | toolbar menu | Sequential pause of active jobs | Not atomic; failures reported per job |
| Resume all | toolbar menu | Requeue paused jobs honoring concurrency | — |
| Filter empty | — | `QueueEmpty` with "New download" CTA | Not designed — track gap |

## State transition rules

```
waiting → active | canceled
active → pausing | paused | converting | completed | failed
pausing → paused
paused → queued(waiting) | canceled
converting → completed | failed
failed → waiting (retry)
```
Any action not valid for the current status is not rendered. Buttons never flip into an invalid state.

## Keyboard

| Key | Action |
|---|---|
| `Space` | Pause/resume the focused row |
| `Delete` | Cancel the focused row (with confirm) |
| `↑`/`↓` | Move row focus |
| `Cmd/Ctrl+Shift+P` | Pause all |

## Progress handling

- `download:progress` events patch the query cache; the row re-renders at most 4×/s per job.
- If `totalBytes` is unknown, show an indeterminate bar and no percentage; never fabricate 100%.
- Speed shows `—` when 0; ETA hides instead of showing `∞`.
- On `completed`, the row keeps its position for 1 s, then animates into the completed group (no layout jump if
  reduced-motion is set).

## Error and interruption

- Engine crash: `engine:status` → `unavailable`; active rows become `interrupted` after reconciliation; banner in
  status bar; Retry available.
- Disk full (`E_DISK_FULL`): row failed with explicit reason; Retry disabled until storage changes.
- Cancel failure: row returns to previous status and a toast explains; never leave a row stuck in `canceling`.

## Explicitly not implemented

- Drag-to-reorder, per-job speed limits, scheduling, auto-retry loops, notifications per row (handled by toasts).
- No "pause all" keyboard shortcut when the list is empty.
