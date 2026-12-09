# 04 · Download History — Interactions

| Element | Trigger | Behavior |
|---|---|---|
| Search input | type (debounced 250 ms) | `list_history({query})`, cursor reset |
| Clear search | `Esc` or clear button | Restores unfiltered first page |
| Kind filter | click | AND with search; resets cursor |
| Outcome filter | click | AND with other filters |
| Column sort | header click | newest ⇄ oldest, or largest; persists for the session |
| Row click | — | Selects (no navigation); double-click opens the file |
| Open | row action | `open_file`; disabled if missing |
| Reveal | row action | `reveal_in_folder` |
| Remove entry | row action | Confirm-free single removal + toast `3:11820`; states the file is kept |
| Clear history | toolbar | Confirm dialog with count; keeps files; irreversible for rows |
| Load more | footer | Appends next cursor page; no scroll jump |

## Keyboard

| Key | Action |
|---|---|
| `/` or `Cmd/Ctrl+K` | Focus search |
| `Esc` | Clear search / close menu |
| `↑`/`↓` | Move row selection |
| `Enter` | Open selected row's file |
| `Delete` | Remove selected entry (file kept) |

## Query semantics

- Filters combine with AND: `query AND kind AND outcome`.
- `%` and `_` in the search box are escaped — they match literally.
- Sorting is stable; ties break by id so pagination never duplicates or skips rows.
- Changing any filter resets the cursor to the first page.

## Edge cases

| Case | Behavior |
|---|---|
| No history at all | `never` empty state with New Download CTA |
| Filters yield nothing | `no-matches` state with "Clear filters" |
| File deleted outside the app | Row stays; open/reveal disabled with "Missing on disk" |
| Very long title | Two-line clamp + tooltip, row height fixed |
| Entry removed while open in another view | Optimistic removal, then refetch on focus |
| Search during load-more | In-flight page discarded |

## Feedback

- Removal: toast `3:11820`, 4 s, undo **not** offered for history (file untouched, row is just a record).
- Clear all: confirm dialog, then toast with the count.
- Failures to open/reveal: toast with the OS reason; never a dialog.

## Explicitly not implemented

- No CSV/JSON export, no date-range picker, no bulk selection, no retention policy UI.
- No editing of outcomes; a retry creates a **new** queue job, not a history mutation.
