# 04 · Download History — Specification

## A. Purpose

A durable record of every download attempt and its outcome. It exists so the user can find "that file from last week",
understand why something failed, and audit what the app did — without re-downloading.

Users: anyone returning to a file, anyone diagnosing a failure.

Problem solved: browser history forgets downloads; failed downloads leave no explanation.

## B. Figma reference

- Page: `PAGE 03 — Main Application`
- Frame: `Download History` — node `3:2790` (1440×960)
- Sections: `Page introduction` `3:2992`, `History tools` `3:2996`, `View filters` `3:3006`,
  `Download history table` `3:3015`, `History footer` `3:3131`
- States (`PAGE 04`/`07`): empty `3:4472`, search `3:8801`, audio filter `3:9012`, video filter `3:11609`,
  search+video `3:14515`, no audio matches `3:14607`, entry removed `3:11820`, oldest first `3:12031`,
  largest first `3:12242`, sort menu `3:10112`

## C. Layout

| Region | Content |
|---|---|
| Header | Standard shell |
| Intro | Title + subtitle with total count |
| Tools | Search input (`3:2996`), sort/date menu (`3:10112`), actions |
| Filters | All / Video / Audio, plus outcome filter (completed/failed/canceled/restricted) |
| Table | Thumb, title + source, kind, size, duration, outcome badge, date, actions |
| Footer | Result count + paginated "Load more" |

Rows are table-like on desktop; collapses to two-line rows at 1024 (undesigned — documented gap).

## D. Components

`HistoryTable`, `HistoryToolbar`, `HistoryRow`, `HistoryEmpty`, shared `Input`, `Badge`, `MediaThumb`,
`DateSortMenu`. See `COMPONENTS.md`.

## E. Data

```ts
interface HistoryQuery {
  query?: string;
  kind?: "video" | "audio";
  outcome?: "completed" | "failed" | "canceled" | "restricted";
  sort?: "newest" | "oldest" | "largest";
  cursor?: string;
  limit?: number;
}
```
`HistoryEntry` from `INTEGRATION_CONTRACTS.md` §2. Search matches title, source site, and file name (not path).

## F. Interactions

Search (debounced 250 ms), filter, sort, open file, reveal, remove entry (row only), clear history (confirm),
load more. Removing history must never delete the file — the confirmation copy says so.

## G. States

| State | Figma |
|---|---|
| Populated | `3:2790` |
| Empty (never downloaded) | `3:4472` |
| Search results | `3:8801` |
| Filter applied | `3:9012`, `3:11609` |
| No matches | `3:14607` |
| Entry removed | `3:11820` |
| Sorted oldest / largest | `3:12031`, `3:12242` |
| Loading next page | not designed — inline spinner in footer |

## H. Integration

| Call | Use |
|---|---|
| `list_history` | Paged query |
| `remove_history_entry` | Single row removal |
| `clear_history` | Bulk removal (confirm) |
| `open_file` / `reveal_in_folder` | Row actions |

No events required except `download:completed` → invalidate first page if the page is open.

## I. Testing

- Unit: query building, sort mapping, `LIKE` escaping, cursor pagination, empty-vs-no-match distinction.
- Component: row outcomes, long titles, missing file, no-match state.
- Integration: 1 000 rows paged correctly; search with `%` and `_` returns literal matches.
- E2E: complete a download → row appears → search by title → open file → remove entry.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: history is append-only and independent of the queue; deleting an entry never
deletes a file; every designed state reachable; search cannot inject SQL.
