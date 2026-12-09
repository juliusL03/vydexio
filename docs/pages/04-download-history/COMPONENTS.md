# 04 · Download History — Components

## Page-specific

### `HistoryToolbar`
- **Figma:** `3:2996`
- **Props:** `{ query; onQueryChange; kind; onKindChange; outcome; onOutcomeChange; sort; onSortChange; onClear }`
- **Rules:** search debounced; filters combine with AND; active filters shown as removable chips; "Clear history"
  is `Danger` and confirmed.

### `HistoryTable`
- **Figma:** `3:3015`
- **Props:** `{ items: HistoryEntry[]; sort; onSort; onOpen; onReveal; onRemove; loadingMore; hasMore }`
- **Rules:** sticky header; sortable Date and Size columns; row height 56; no zebra stripes; 1px `--color-border`
  separators; thumbnail 64×36.

### `HistoryRow`
- **Columns:** thumb · title (+source line) · kind badge · size · duration · outcome badge · date · actions menu.
- **Rules:** missing file → open/reveal disabled with tooltip; outcome badge maps 1:1 to outcome enum;
  failed rows show the error code on hover via tooltip, not in the row text.

### `HistoryEmpty`
- **Figma:** `3:4472`
- **Props:** `{ variant: "never" | "no-matches"; onNewDownload; onResetFilters }`
- **Rules:** "never" offers New Download; "no-matches" offers Clear filters. These are different messages and must
  not be collapsed into one.

### `HistoryFooter`
- **Figma:** `3:3131`
- **Props:** `{ total; loaded; hasMore; onLoadMore }`
- **Rules:** "Showing 50 of 214" + Load more; disabled while loading.

## Shared components used

`Input` (search), `Badge`, `MediaThumb`, `DateSortMenu` (`3:10112`), `ConfirmDialog`, `Toast`, `Table` primitive.

## Composition

```
DownloadHistoryPage
├── HistoryToolbar
├── FilterChips
├── HistoryTable
│   └── HistoryRow × n
├── HistoryEmpty (never | no-matches)
└── HistoryFooter
```

## Constraints

- No editing of history rows (title, date, outcome are immutable facts).
- No free-text date parsing in MVP; sort options only.
- No export/CSV in MVP (future).
- Search must be server-side (SQL), never filtering a fully-loaded array.
