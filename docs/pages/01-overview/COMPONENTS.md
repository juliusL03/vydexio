# 01 · Overview — Components

Only the components below. Anything else is a shared component you must reuse first.

## Page-specific

### `QuickDownloadCard`
- **Responsibility:** capture a URL and hand it to the analyze flow. It does not analyze.
- **Figma:** `3:1236` (input `3:1238`-class, heading "Quick download", permission note)
- **Props:**
  ```ts
  interface QuickDownloadCardProps {
    onAnalyze: (url: string) => void;      // navigates to /new-download?url=…
    disabled: boolean;                     // engine unavailable
    disabledReason?: string;
    initialValue?: string;                 // returning from New Download
  }
  ```
- **Behavior:** paste button reads clipboard via `navigator.clipboard`; client-side scheme check only for immediate
  feedback; `Enter` submits; trimmed input; empty input keeps the button disabled.
- **Not responsible for:** validation authority, analysis, download start.

### `StatCard`
- **Figma:** inside `Download summary` `3:1255`
- **Props:** `{ label: string; value: number; tone?: "default" | "success" | "primary" }`
- **Rules:** three cards inline at ≥1280, wrap to one column below; value uses tabular numerals.

### `RecentList`
- **Figma:** `Recent activity and workspace` `3:1280`
- **Props:** `{ items: LibraryItem[]; onOpen; onReveal; onRemove?; emptyState?: ReactNode }`
- **Rules:** max 6 rows; each row is a shared `MediaRow`; per-row menu uses `FileActionsMenu`.
  Missing files render disabled with "Missing on disk".

## Shared components used

| Component | Role here |
|---|---|
| `AppShell`, `Sidebar`, `WindowHeader` | Shell (built once in Milestone 1) |
| `LocalStatusBar` | Engine/workspace status line |
| `MediaRow`, `MediaThumb` | Recent items |
| `Button` (`Primary`, `Secondary`) | Analyze, Open folder |
| `Input` (Default/Focused/Error) | URL field |
| `IconButton` | Header actions |
| `FileActionsMenu` | Per-row actions |
| `StorageSummary` | Sidebar storage block |
| `ProfileGuest` | Sidebar identity |
| `EmptyState` | Empty recents (proposed shared component) |

## Composition sketch

```
OverviewPage
├── LocalStatusBar
├── Welcome
├── QuickDownloadCard
├── StatCard × 3
└── RecentList
    └── MediaRow × n ── FileActionsMenu
```

## Props that must not exist

- No `theme` prop (theme is global).
- No `width`/`sidebarCollapsed` props (the shell is fixed).
- No `onDownloadStart` on this page — starting a download belongs to `02-new-download`.
