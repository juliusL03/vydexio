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
- **Props:** `{ items: LibraryItem[]; onOpen; onReveal; onViewHistory; empty?: ReactNode; loading? }`
- **Rules:** max 6 rows; each row is a shared `MediaRow`; per-row menu uses `RecentFileMenu`
  (the Open file / Open containing folder subset of `FileActionsMenu`). Missing files render disabled with
  "Missing on disk" and no menu.
- **Implementation:** `src/routes/overview/RecentList.tsx`, `src/routes/overview/OverviewView.tsx`.

### `WorkspaceCard`
- **Figma:** `3:1334` inside `3:1281`
- **Props:** `{ folderPath: string; onRevealFolder; onOpenLibrary }`
- **Rules:** 288px wide at ≥1280 (full-width below), `Surface` + 12px radius, 24px padding; the folder path is the
  reveal action and `Open Media Library` navigates to `/library`.

### `Welcome`
- **Figma:** `3:1233`
- **Rules:** 30px/600 headline and one 14px `Secondary` line, 8px gap; shared by the normal and first-run variants.

## Shared components used

| Component | Role here |
|---|---|
| `AppShell`, `Sidebar`, `WindowHeader` | Shell (built once in Milestone 1) |
| `LocalStatusBar` | Engine/workspace status line |
| `MediaRow`, `MediaThumb` | Recent items |
| `Button` (`Primary`, `Secondary`) | Analyze, Open folder |
| `Input` (Default/Focused/Error) | URL field |
| `IconButton` | Header actions |
| `RecentFileMenu` | Per-row actions |
| `StorageSummary` | Sidebar storage block |
| `ProfileGuest` | Sidebar identity |
| `EmptyState` (`variant="inline"`) | Empty recents (`3:4464`) |

## Composition sketch

```
OverviewPage (route: fetch + navigation)
└── OverviewView (pure)
    ├── Welcome
    ├── QuickDownloadCard
    ├── StatCard × 3            (normal / empty)
    │   or EmptyState inline    (first run)
    └── RecentList + WorkspaceCard
        └── MediaRow × n ── RecentFileMenu
```

## Props that must not exist

- No `theme` prop (theme is global).
- No `width`/`sidebarCollapsed` props (the shell is fixed).
- No `onDownloadStart` on this page — starting a download belongs to `02-new-download`.
