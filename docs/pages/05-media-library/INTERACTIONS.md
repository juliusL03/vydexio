# 05 · Media Library — Interactions

| Element | Trigger | Behavior |
|---|---|---|
| Search | type (250 ms debounce) | SQL query; resets cursor |
| Kind filter | click | AND with search |
| Sort | menu | newest / oldest / largest / name |
| View toggle | click | grid ⇄ list; persisted in settings (UI pref) |
| Card click | single | selects |
| Card double-click / Open | — | `open_file` with OS default app |
| Card Enter | keyboard | `open_file` |
| Preview | hover action or `Space` | opens `MediaPreview` overlay |
| Preview next/prev | `←`/`→` in overlay | navigates within the current filtered list |
| Reveal | action menu | `reveal_in_folder` |
| Delete | action menu | Opens `ConfirmDeleteFile` `3:4924`; primary is destructive; copy states OS trash |
| Footprint | footer | `get_storage_stats`; updates after delete/refresh |
| Refresh | toolbar | `library_refresh`; reports scanned/missing |
| Missing item | — | Actions disabled; menu offers "Remove from library" (row only) |

## Keyboard

| Key | Action |
|---|---|
| `/` | Focus search |
| `Space` | Preview focused item |
| `Enter` | Open focused item |
| `Delete` | Delete (with confirm) |
| `←`/`→` | Move focus in grid |
| `Esc` | Close preview / menu |

## Filesystem honesty rules

- The library never deletes a row because a file disappeared; it sets `missing_at` and shows it.
- `library_refresh` runs at startup (bounded), after each completed download, and on demand.
- Deleting a file moves it to the OS trash. If trash fails, the row stays and a toast explains the error.
- Files outside the approved download root are indexed read-only and cannot be deleted from the app.

## Edge cases

| Case | Behavior |
|---|---|
| File renamed externally | Treated as missing + a new untracked file; no auto-merge in MVP |
| Duplicate content | Not detected in MVP (hash column exists, unused) — no dedupe claim in UI |
| Thumbnail generation failed | Neutral placeholder with kind icon |
| Empty after filtering | `no-matches` state, not the `empty` state |
| Delete while previewing | Preview closes, list refetches |

## Explicitly not implemented

- Bulk select, batch delete, tagging, collections, import existing folder, rename, duplicate detection, cloud sync.
