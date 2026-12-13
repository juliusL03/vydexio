# Component Catalog

Shared components, derived from `PAGE 02 — Design System` (`3:39`) and the repeated "Sidebar / Window header /
Local status bar" structure found on all eight main screens. Build order follows the dependency column.

## Tier 0 — primitives (from Figma component library)

| Component | Figma node | Variants / states | Props (TS) | Used by |
|---|---|---|---|---|
| `Button` | `3:84`–`3:92` | `Primary`, `Hover`, `Secondary`, `Danger`, `Disabled`. Hover and Disabled are CSS/native states, not props | `variant`, `iconLeft?`, `iconRight?`, `loading?`, `fullWidth?`, `children` | every screen |
| `Input` | `3:95`–`3:99` | `Default`, `Focused`, `Error` (Focused is `:focus-within`) | `leadingIcon?`, `trailingSlot?`, `error?`, native input props | New Download, History, Library, Settings |
| `Badge` | `3:102`–`3:112` | `downloading`, `completed`, `paused`, `failed`, `waiting`, `coming-soon` | `status`, `label?`, `dot?`, `live?` | Queue, History, Library, Account, Pricing |
| `Icon` | 28 symbols (`3:115`) | size 24 (16/18/20 where needed) | `name`, `size`, `className`, `label?` | everywhere |
| `Switch` | `3:14421` off / `3:14423` on | off / on / disabled | `checked`, `onChange`, native button props | Settings, filters |
| `Checkbox` | **none** (inferred) | unchecked / checked / disabled | `label?`, `description?`, native input props | Filters, future screens |
| `Select` | `3:221` closed (`3:226` open) | closed / open / disabled | `options`, native select props | New Download, Settings |
| `ProgressBar` | `3:214`–`3:218` | `active` / `paused` / `completed` | `value`, `state`, `label` | Queue, Overview |
| `Tooltip` | **none** (inferred) | top / bottom | `label`, `children`, `side?` | Account, Pricing, disabled actions |

**Measured (Sprint 3):** Button 160×40, 13px/600, radius 8, 8px gap; Primary `Primary` → Hover `Hover`,
Secondary/Disabled `Elevated`, Danger `Error` with `Background` text. Input 360×48, 1px border, 16px left
inset. Badge 112×28, 12px/500. Select 240×40, 13px/400, 24px chevron. Switch 36×20, 14px thumb inset 3px.
Progress 280×6, 8px radius. Focus is a 1px `Primary` border on Input and the global 2px outline elsewhere.

**Rules** — one implementation, many call sites. `Button` has exactly the three action variants in Figma; Hover and
Disabled are states, and a fourth action variant requires a decision record. `Badge` never takes raw colours; pages
map `DownloadStatus` to a badge status. `Checkbox` and `Tooltip` have no Figma node — they are marked inferred and
must be revisited when a designed screen introduces them.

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
| `MediaCard` | Library grid `3:3369` | 370×242; 132px preview, 13px/500 title, 11px meta/date, hover-revealed menu |
| `MediaRow` | History `3:9297`, Overview `3:1286` | Slot-driven; 80px comfortable / 44px compact; mirrors `Table` column widths |
| `MediaThumb` | `3:3370` (card), `3:9298` (row) | `#29394A` fill, 8px radius; `fill`/`video`/`square`, duration chip, missing overlay |
| `FileMeta` | `3:457`-class nodes | Rendered as text inside `MediaCard`/`MediaRow`; no standalone component |
| `Table` | `3:3015` | 40px sticky header, ARIA table/grid roles, sortable columns, cursor-paging footer slot |
| `ViewToggle` | `3:3350` / `3:3354` | Two 40×40 `Elevated` squares, 18px icons, 16px gap; selected state inferred |
| `EmptyState` | `3:4679` (History), `3:4885` (Library) | Icon, one-line explanation, single CTA |
| `Skeleton` | not designed | Elevated fill + pulse for table/grid loading; composed by pages |
| `StatCard` | Overview "Download summary" `3:1256` | 24px padding, 13px label + 18px icon, 30px/600 value, 12px caption |

**Measured (Sprint 5):** Library card is 370.67×242 → `Surface`, 1px `Border`, 12px radius, 12px padding, 10px gap;
the preview fills the content width at 132px tall (`h-33`) with an 8px radius and `#29394A`; the title row is 20px
with an 18px menu glyph; meta/date are 11px `Secondary`; "Local file" is 10px `Success`. History row is 80px with a
64×44 thumb, 16px gaps, a 1px top border, fixed data columns of 88/88/144/112px and a 40px actions cell; the header
is 40px with 11px uppercase `Secondary` labels. The compact Overview row is 44px. Stat cards are 373.33×149 with
16px between cards. View toggle squares are 40×40.

**Rules** — `MediaRow` is the single row primitive for History (inside `Table`), Library list and Overview recents;
`MediaCard` composes `MediaThumb`. `Table` uses ARIA table semantics (`table`/`columnheader`/`row`/`cell`) so the same
row works in non-table lists; the History acceptance criteria explicitly allow equivalent grid roles. Sorting is
presentational — the caller owns the data order. Header and row widths come from the same `TableColumn.className`
through table context. `MediaThumb` uses exported icons as placeholders until cached artwork exists; the duration chip
and missing overlay are inferred. `MediaCard` reveals actions on hover/focus per the page spec (the static frame shows
them always). `ViewToggle`'s selected treatment and `Skeleton` are inferred — no frame draws them.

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
| `Toast` | `3:5051` (+ `3:5062`, `3:5073`) | 448×76 | 4 s auto-dismiss, max 3, tone-coloured title |
| `FileActionsMenu` | `3:5084` | 280×234 | Reveal, open, rename?, delete |
| `DateSortMenu` | `3:10112` | 280×380 | History sort/filter (7 options) |
| `QueueActionsMenu` | `3:10127` | 264×268 | Pause, resume, cancel, retry, remove (5 options) |
| `PreferenceOptions` | `3:13215` | 300×356 | Settings value pickers |

**Measured (Sprint 4):** Dialog root is `Surface`, 1px `Border`, 16px radius, 32px padding, 16px gap; title 22px/600,
body 14px `Secondary`, heading icon 32, close 18px inside a 24px box. Actions are 176px (secondary) and 208px
(primary/danger). Toast card: 448×76, 12px radius, 16px padding, 24px icon, 13px/600 tone title, 12px `Secondary`
body, 16px dismiss inside a 20px box. File menu rows are 40px; date/queue rows are 36px. Empty states are `Surface`
with a 1px `Border`, 12px radius, `px-6 py-36`, 40px icon, 24px/600 title, 14px `Secondary` body, and an optional
176×40 primary action. Eight real dialog frames exist (`3:4907`–`3:5031`); the design-system board `3:242` supplies
the Information (`3:232`) and Destructive (`3:237`) types, so the brief's "9 dialogs" is a count discrepancy.

**Rules** — destructive dialogs focus the safe action (`Keep downloading` / `Keep file`) via `initialFocusRef`; all
other dialogs focus the panel. Dialogs portal to `document.body`, trap Tab/Shift+Tab, close on Escape/scrim/close,
restore the opener's focus and set `body.vy-modal-open`. Menus support Arrow/Home/End, close on Escape/Tab/outside
pointerdown and return focus to the trigger. Toast placement (bottom-right), the 4 s timer and the 3-toast cap are
inferred product choices — there is no interactive prototype.

## Tier 4 — page composition (Sprint 6, Overview)

These are screen components, not shared primitives: they live in `src/routes/<screen>/` and compose Tier 0–3
components. Only promote one to `src/components/` when a second screen reuses it.

| Component | Figma node | Composes | Notes |
|---|---|---|---|
| `OverviewView` | `3:281` | `Welcome`, `QuickDownloadCard`, `StatCard`, `RecentList`, `WorkspaceCard`, `EmptyState` | Pure view: receives bootstrap + `LibraryItem[]`, emits navigation and file actions. No IPC |
| `Welcome` | `3:1233` | — | 30px/600 headline + 14px `Secondary` line, 8px gap; shared by normal and first-run |
| `QuickDownloadCard` | `3:1236` | `Input`, `Button`, `Icon` | Scheme validation, clipboard paste, Cmd/Ctrl+V, disabled engine reason; hands `?url=…` to `/new-download` |
| `RecentList` | `3:1280` | `MediaRow`, `MediaThumb`, `RecentFileMenu`, `EmptyState` | Max 6 rows; 64×44 thumb; missing files render disabled without a menu |
| `WorkspaceCard` | `3:1334` | `Icon`, `Button` | 288px at ≥1280, full width below; folder path reveals, `Open Media Library` navigates |
| `RecentFileMenu` | `3:1290` | `Menu` | Two-action subset (Open file / Open containing folder) of `FileActionsMenu` |

**Rules** — `OverviewView` is pure and takes handlers, so states are testable without Tauri. The route container
(`src/routes/overview/index.tsx`) owns the bootstrap query, null-state guards and `invoke` calls. Loading renders
`—` stat values and a recents skeleton; bootstrap failure renders an inline retry panel. The first-run variant
(`3:4293`) replaces the stats row with an `EmptyState variant="inline"`; empty recents use the same inline variant
(`3:4464`). The engine-unavailable card is a documented deviation — no Figma frame exists.

## Tier 5 — page composition (Sprint 7, New Download)

Again screen components in `src/routes/new-download/`. The route container owns IPC, clipboard toasts, navigation and
the bootstrap folder; every child is pure and receives values + callbacks.

| Component | Figma node | Composes | Notes |
|---|---|---|---|
| `NewDownloadPage` (`index.tsx`) | `3:1348` | all of the below, `useReducer`, `invokeCommand` | Owns analyze/cancel (request-id guard), `?url=` auto-analyze, Escape cancel, folder picker, submit + navigate; renders a polite live region |
| `newDownloadReducer` (`reducer.ts`) | — | — | URL gate, request-id cancellation, result→phase mapping, recommendation (`best ≤1080p with audio`), tab/selection rules, `submitBlocker`, output filename/extension |
| `UrlAnalyzer` | `3:1519` / `3:1522` / `3:1540` | `Input`, `Button`, `Icon`, `Toast` | Idle copy, URL field, Paste, Cmd/Ctrl+V outside inputs, Analyze form submit |
| `PageIntro` / `AnalyzingPanel` / `FailurePanel` (`AnalyzeStates.tsx`) | `3:3640` / `3:3767` / `3:3896` / `3:4025` | `Button`, `Icon` | 400×6 `vy-analyze-bar` sweep + Cancel; failure copy verbatim; Retry only for `unavailable`/retryable errors |
| `SourceSummary` | inside `3:3467` / `3:4154` | `MediaThumb` | 248×144 preview, overline, 22px clamped title, `duration · size · resolution`, source host |
| `FormatPicker` | `3:3597` | `VideoFormatList`, `AudioConversionList` | 36px Video/Audio tabs only when both kinds exist; renders the single list otherwise |
| `VideoFormatList` | rows from `3:3467` | `Icon` | Native radio group, best-first, one Recommended chip, no-audio chip + note, `~` estimates |
| `AudioConversionList` | `3:4154` (inferred) | `Icon` | Original first (`No conversion`), codec + bitrate, lossy warnings, duration × bitrate estimate |
| `SaveToDevice` | `3:3619` | `Button`, `Icon` | 368px at ≥1280, location + Change location, size/processing rows, read-only filename, Cancel/Download, blocker + `role="alert"` |

**Rules** — one result panel at a time; video/audio is a tab, not two stacked lists; analysis is inline (no dialog);
Download is disabled whenever `submitBlocker` returns a reason and double submission is prevented by a ref plus the
`submitting` state. `Badge`, `MediaRow`, `ProgressBar` and `EmptyState` are intentionally not used here.

## Dependency order for Milestones 2–3

```
Icon → Badge → Button → Input → Switch/Checkbox/Select → ProgressBar → Tooltip
  → PageTitle → IconButton → ActivityIndicator → NavItem → NavGroup
  → StorageSummary → ProfileGuest → Sidebar → WindowHeader → LocalStatusBar → AppShell
  → MediaThumb → MediaRow/MediaCard → Table → EmptyState → StatCard
  → Dialog (+8 designed dialogs) → Menu (3 composed) → Toast → EmptyState
  → Welcome → QuickDownloadCard → RecentList → WorkspaceCard → OverviewView
  → UrlAnalyzer → PageIntro/AnalyzingPanel/FailurePanel → SourceSummary
  → VideoFormatList → AudioConversionList → FormatPicker → SaveToDevice → NewDownloadPage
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
