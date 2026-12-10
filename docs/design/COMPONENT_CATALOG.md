# Component Catalog

Shared components, derived from `PAGE 02 — Design System` (`3:39`) and the repeated "Sidebar / Window header /
Local status bar" structure found on all eight main screens. Build order follows the dependency column.

## Tier 0 — primitives (from Figma component library)

| Component | Figma node | Variants / states | Props (TS) | Used by |
|---|---|---|---|---|
| `Button` | `3:84`–`3:92` | `Primary`, `Hover`, `Secondary`, `Danger`, `Disabled` | `variant`, `size`, `iconLeft?`, `iconRight?`, `loading?`, `fullWidth?`, `onClick`, `disabled` | every screen |
| `Input` | `3:95`–`3:99` | `Default`, `Focused`, `Error` | `value`, `onChange`, `placeholder`, `error?`, `leadingIcon?`, `trailingSlot?`, `disabled`, `readOnly` | New Download, History, Library, Settings |
| `Badge` | `3:102`–`3:112` | `Downloading`, `Completed`, `Paused`, `Failed`, `Waiting`, `Coming soon` | `status`, `label?`, `dot?` | Queue, History, Library, Account, Pricing |
| `Icon` | 20 symbols (`3:116`–`3:173`, +8 in states) | size 24 (16/20 where needed) | `name`, `size`, `className`, `aria-label` | everywhere |
| `Checkbox` / `Radio` / `Switch` | inferred in Settings groups (`3:2015`) | default / checked / disabled | `checked`, `onChange`, `label`, `description?` | Settings, filters |
| `ProgressBar` | inferred in Queue rows (`3:2657`) | determinate / indeterminate / paused / failed | `value`, `state`, `showLabel?` | Queue, Overview |

**Rules** — one implementation, many call sites. `Button` has exactly the five variants in Figma; a sixth requires a
decision record. `Badge` maps 1:1 to `DownloadStatus`; never pass raw colors.

## Tier 1 — shell (identical on all screens; highest reuse risk)

| Component | Figma node | Responsibility |
|---|---|---|
| `AppShell` | `3:342` (per screen) | Two-column layout: fixed `Sidebar` + `MainWorkspace`, content scroll container |
| `Sidebar` | `3:282` | Hosts wordmark, nav groups, divider, local workspace panel |
| `Wordmark` | `3:283` | Mark 30×30 + "VYDEXIO" text 88×29 |
| `NavItem` | `3:292` etc. (`instance`) | 192×44 row, icon+label. Measured active: `Selection` bg + `Text` label; the icon stays `Secondary` |
| `NavGroup` | — | Grouping + "WORKSPACE" overline; handles divider before Settings; roving tabindex per group |
| `StorageSummary` | `3:329` (192×103) | Folder icon + "Everything stays local" + used/total text; opens Settings |
| `ProfileGuest` | `3:335` (192×56) | Local identity: 12px "Local workspace" + 10px "Free · No account needed"; opens Account |
| `WindowHeader` | `3:343` | 72px; page title left; activity indicator + theme + notifications + account + window controls right |
| `PageTitle` | `3:344` | 14px/600, 21px line box; one line, truncates |
| `ActivityIndicator` | `3:345` (134×18) | Compact live status: 16px icon + 12px active count. Never a spinner alone |
| `IconButton` | `3:350`, `3:354`, `3:358` | 32×32, 8px radius, 18px icon, hover `Elevated` |
| `WindowControls` | `3:362` (63×24) | Windows/Linux: designed caption cluster wired to `core:window`. macOS: native traffic lights, no duplicate cluster (ADR-013) |
| `LocalStatusBar` | `3:365` etc. | One-line workspace/engine/permission status under the header |
| `PageContainer` | `3:364` | 1216×888, 32px inset, scroll + top padding |

`AppShell`, `Sidebar`, `WindowHeader`, `LocalStatusBar` are implemented **once** in Milestone 1. Page specs assume they exist.

## Tier 2 — data display

| Component | Figma evidence | Notes |
|---|---|---|
| `MediaCard` | Library grid `3:3367` | Thumbnail, duration overlay, title, meta, hover actions menu |
| `MediaRow` | Library list / History table `3:9223`, `3:3015` | Columns vary per page — same primitive, slot-driven |
| `MediaThumb` | `Media preview / …` nodes | 16:9 (video), 1:1 (audio); placeholder for missing |
| `FileMeta` | `3:457`-class nodes | "24.8 MB · 1080p · 00:42" |
| `Table` | `3:3015` | Sticky header, sortable columns, zebra-free, 1px row borders |
| `EmptyState` | `3:4472`, `3:4687` | Icon, one-line explanation, single CTA |
| `Skeleton` | not designed | Use sparingly; prefer real layout with muted placeholders |
| `StatCard` | Overview "Download summary" `3:1255` | Label + value + delta; 3 across |

## Tier 3 — overlays and feedback

| Component | Figma node | Size | Notes |
|---|---|---|---|
| `Dialog` | `3:4907` etc. | 480×261 (confirm), 480×325 (folder) | Title + body + 1–2 actions; destructive uses `Danger` |
| `ConfirmCancelDownload` | `3:4907` | 480×261 | Primary = "Keep downloading" |
| `ConfirmDeleteFile` | `3:4924` | 480×261 | Copy must state the file is moved to trash |
| `ChangeFolderDialog` | `3:4941` | 480×325 | Path input + native picker |
| `UnsupportedDialog` | `3:4963` | 480×261 | Explains why; no retry |
| `CompletedDialog` | `3:4980` | 480×261 | Reveal in folder / open |
| `FailedDialog` | `3:4997` | 480×261 | Error reason + retry |
| `UpdateDialog` | `3:5014` | 480×261 | Version notes + restart |
| `RestrictionDialog` | `3:5031` | 480×261 | Permission/source restriction; no bypass affordance |
| `Toast` | `3:5048` | ~440×194 board | 4 s auto-dismiss, max 3 |
| `FileActionsMenu` | `3:5084` | 280×234 | Reveal, open, rename?, delete |
| `DateSortMenu` | `3:10112` | 280×380 | History sort/filter |
| `QueueActionsMenu` | `3:10127` | 264×268 | Clear, pause all, resume all |
| `PreferenceOptions` | `3:13215` | 300×356 | Settings value pickers |

## Dependency order for Milestone 2

```
Icon → Badge → Button → Input → Switch/Checkbox → ProgressBar
  → PageTitle → IconButton → ActivityIndicator → NavItem → NavGroup
  → StorageSummary → ProfileGuest → Sidebar → WindowHeader → LocalStatusBar → AppShell
  → MediaThumb → MediaRow/MediaCard → Table → EmptyState → StatCard
  → Dialog (+9 variants) → Toast → menus
```

## Conventions

- One folder per component: `src/components/ui/button/{Button.tsx,button.variants.ts,Button.test.tsx}`.
- Variants implemented with a small class-variance helper; no runtime style objects where a class suffices.
- Every component takes `className` and forwards `ref`; no component reads global state.
- `aria-*` is mandatory for icon-only buttons (`aria-label`) and status badges (`role="status"` where live).
- Components never format domain data; formatting lives in `lib/format.ts` and is passed in.

## Anti-patterns to reject in review

- A page-local copy of `Button`/`Badge`/`NavItem`.
- Hardcoded hex or px that exists as a token.
- A dialog implemented with a page-specific overlay instead of `Dialog`.
- Icons drawn inline as paths instead of the exported set.
