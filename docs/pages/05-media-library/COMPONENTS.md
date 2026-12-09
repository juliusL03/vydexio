# 05 · Media Library — Components

## Page-specific

### `LibraryToolbar`
- **Figma:** `3:3342`
- **Props:** `{ query; onQueryChange; kind; onKindChange; sort; onSortChange; view; onViewChange; onRefresh }`
- **Rules:** view toggle is a two-state segmented control with icons `grid` / `list`; refresh shows a spinner only
  on the refresh button, never a full-page overlay.

### `MediaGrid`
- **Figma:** `3:3367`
- **Props:** `{ items: LibraryItem[]; onOpen; onReveal; onDelete; onPreview }`
- **Rules:** `repeat(auto-fill, minmax(232px, 1fr))`; 16px gap; 2/3/4 columns at 1024/1280/1440; stable keys; keeps
  scroll position across view switches.

### `MediaCard`
- **Props:** `{ item: LibraryItem; onOpen; onReveal; onDelete; onPreview }`
- **Layout:** thumb 16:9 with 12px radius, duration pill bottom-right, title 2-line clamp, meta (kind · size).
- **Rules:** hover reveals `FileActionsMenu` trigger (`3:5084`); missing items use a muted thumb + "Missing on disk"
  and disable open/reveal/delete-file (offer "Remove from library" instead).

### `MediaList`
- **Figma:** `3:9223`
- **Rules:** rows 56px; same slots as `MediaCard` but horizontal; shares `MediaRow` with History where possible.

### `MediaPreview`
- **Figma:** `3:5110`
- **Props:** `{ item: LibraryItem; onClose; onNext?; onPrevious? }`
- **Rules:** video uses an HTML5 `<video>` with local file URL; audio uses a minimal player; images render inline.
  No remote URLs in the preview. Unsupported codecs fall back to "Open in default app".

### `LibraryEmpty`
- **Figma:** `3:4687`
- **Props:** `{ variant: "empty" | "no-matches"; onNewDownload; onResetFilters }`

## Shared components used

`Input`, `MediaThumb`, `Badge`, `FileActionsMenu`, `ConfirmDialog` (`3:4924`), `Toast`, `EmptyState`,
`ViewToggle` (new shared primitive — add to catalog).

## Composition

```
MediaLibraryPage
├── LibraryToolbar
├── MediaGrid | MediaList
├── LibraryEmpty
├── LibraryFooter
└── MediaPreview (overlay, when open)
```

## Constraints

- One preview overlay maximum; `Esc` closes and returns focus to the originating card.
- No inline rename in MVP.
- No drag-and-drop file import in MVP.
- Thumbnails are cached files under the app cache dir, not data URLs in SQLite.
