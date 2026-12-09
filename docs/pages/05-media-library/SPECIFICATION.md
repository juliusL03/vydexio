# 05 · Media Library — Specification

## A. Purpose

The user's local media, indexed and browsable. Grid for visual scanning, list for detail; search and type filters;
direct actions on files; a local preview. The library is an index over real files, never a second copy.

Users: anyone accumulating downloads who needs to find, open, reveal, or delete a file.

Problem solved: downloads scattered across folders with meaningless names and no way to browse them in-app.

## B. Figma reference

- Page: `PAGE 03 — Main Application`
- Frame: `Media Library` — node `3:3134` (1440×960)
- Sections: `Page introduction` `3:3336`, `Library tools` `3:3342`, `View filters` `3:3358`,
  `Media grid` `3:3367`, footer `3:3466`
- States: empty `3:4687`, list view `3:9223`, audio filter `3:12453`, search `3:12650`, file deleted `3:12847`,
  local preview `3:5110`, file actions `3:5084`, delete dialog `3:4924`

## C. Layout

| Region | Content |
|---|---|
| Header | Standard shell |
| Intro | Title + count/size summary |
| Tools | Search, sort, view toggle (grid/list), type filters |
| Grid | Cards with 16:9 thumb, duration overlay, title, meta line, hover action menu |
| List | Rows with thumb, title, kind, size, duration, date, actions |
| Footer | "124 files • 18.4 GB on this device • <folder>" |

## D. Components

`LibraryToolbar`, `MediaGrid`, `MediaCard`, `MediaList`, `MediaPreview`, `LibraryEmpty`, plus shared `MediaThumb`,
`Badge`, `FileActionsMenu`, `ConfirmDialog`. See `COMPONENTS.md`.

## E. Data

```ts
interface LibraryQuery {
  query?: string;
  kind?: "video" | "audio" | "image" | "other";
  sort?: "newest" | "oldest" | "largest" | "name";
  view?: "grid" | "list";
  cursor?: string;
  limit?: number;
}
interface LibraryFooter { fileCount: number; totalBytes: number; folder: string }
```

`LibraryItem` in `INTEGRATION_CONTRACTS.md` §2. `missing: true` means the path no longer exists; such items remain
visible but actions are disabled.

## F. Interactions

Search (debounced), filter by kind, sort, grid/list toggle (persisted), open, reveal, delete (confirm `3:4924`),
preview (`3:5110`), refresh index. Detail in `INTERACTIONS.md`.

## G. States

| State | Figma |
|---|---|
| Grid populated | `3:3134` |
| List view | `3:9223` |
| Empty | `3:4687` |
| Search / filter | `3:12650`, `3:12453` |
| File deleted | `3:12847` |
| Missing file | **not designed** — required state |
| Scan in progress | **not designed** |
| Preview open | `3:5110` |

## H. Integration

| Call | Use |
|---|---|
| `list_library` | Paged query |
| `library_refresh` | Re-stat files; returns scanned/missing |
| `delete_library_file` | Move to OS trash (confirm) |
| `open_file` / `reveal_in_folder` | Actions |
| `get_storage_stats` | Footer summary |

Events: `library:changed` → invalidate list + footer.

## I. Testing

- Unit: sort comparators, kind inference, file-size formatting, missing-state rendering.
- Component: card vs row, duration overlay, missing item, empty, preview.
- Integration: delete removes row and file; external deletion surfaces as missing on refresh.
- E2E: search → filter audio → switch to list → preview → delete → confirm.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: the index never lies about the filesystem; missing files are marked, not
silently removed; delete goes to trash and is confirmed; grid/list preference persists.
