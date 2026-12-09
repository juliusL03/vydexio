# 03 · Download Queue — Specification

## A. Purpose

Live control over work in progress. The user sees what is downloading, what is waiting, what is paused, and can act
without ambiguity: pause, resume, cancel, retry, or clear finished items.

Users: anyone downloading more than one file, or anyone who needs to pause bandwidth.

Problem solved: browser downloads offer no queue, no speed/ETA, no reliable pause, and vanish on crash.

## B. Figma reference

- Page: `PAGE 03 — Main Application`
- Frame: `Download Queue` — node `3:2434` (1440×960)
- Sections: `Page introduction` `3:2636`, `View filters` `3:2646`, `Queue items` `3:2657`
- States (`PAGE 07`): paused `3:8198`, resumed `3:8419`, completed `3:8587`, cleared `3:9422`,
  cancelled `3:9633`, actions menu `3:10127`
- Dialogs: cancel confirm `3:4907`, completed `3:4980`, failed `3:4997`

## C. Layout

| Region | Content |
|---|---|
| Header | Standard shell; `Activity indicator` reflects active count |
| Intro | Title + one-line summary ("2 active · 1 waiting") |
| Filters | All / Active / Waiting / Paused / Completed |
| Queue rows | Thumb, title, source, format badge, progress bar, percent, speed, ETA, per-row actions |
| Bulk actions | Pause all / Resume all / Clear completed (menu `3:10127`) |

Rows are full-width stacked (not a table). Active rows are visually dominant; terminal rows are muted.

## D. Components

`QueueList`, `QueueRow`, `QueueToolbar`, `QueueEmpty`, plus shared `Badge`, `ProgressBar`, `MediaThumb`,
`IconButton`, `FileActionsMenu`. Detail in `COMPONENTS.md`.

## E. Data

```ts
interface QueueView {
  jobs: DownloadJob[];              // ordered: active → paused → waiting → terminal
  activeCount: number;
  waitingCount: number;
  filter: "all" | "active" | "waiting" | "paused" | "completed";
}
```

Source of truth is SQLite via `list_queue`, kept fresh by events. The renderer must not simulate progress between
events — it interpolates only visually (CSS transition), never stores fabricated percentages.

## F. Interactions

Per action in `INTERACTIONS.md`: pause (confirm not required), resume, cancel (confirm `3:4907`), retry, open file,
reveal, clear completed, pause all/resume all, filter. Destructive actions are confirmed; reversible ones are not.

## G. States

| State | Figma | Notes |
|---|---|---|
| Empty | **not designed** | Must be designed before sign-off; use `EmptyState` with "New download" CTA |
| Active | `3:2434` | Progress, speed, ETA, pause + cancel |
| Paused | `3:8198` | Warning badge, resume + cancel, shows "resumable" only when supported |
| Waiting | `3:2434` | Neutral badge, no progress, cancel only |
| Converting | not designed | "Converting audio" label + determinate bar from FFmpeg |
| Completed | `3:8587` | Success badge, open + reveal, clear |
| Failed | `3:4997` | Error badge, reason, retry |
| Cancelled | `3:9633` | Muted row, retry |
| Interrupted | not designed | "Interrupted — app closed" + retry |
| Cleared | `3:9422` | Toast; emptied list |

## H. Integration

| Call | Use |
|---|---|
| `list_queue` | Initial load |
| `pause_download` / `resume_download` / `cancel_download` / `retry_download` | Row actions |
| `clear_queue` | Remove terminal rows (`scope: "completed" \| "all_terminal"`) |
| `open_file` / `reveal_in_folder` | Completed rows |

Events: `download:progress` (≤4/s/job), `download:updated`, `download:completed`, `download:failed`, `queue:changed`.
TanStack Query cache is patched from events; no polling.

## I. Testing

- Unit: ordering comparator, filter predicate, ETA/speed formatting, transition guards (illegal actions disabled).
- Component: every row status; long titles; zero total bytes (indeterminate).
- Integration: event storm (10 jobs × 4/s) does not drop the last state or thrash renders.
- E2E: start two downloads → pause one → resume → cancel other → clear completed.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: progress reflects real bytes; pause is honest about resume support; cancel is
confirmed and removes partials; no UI blocking during cancel; queue survives restart.
