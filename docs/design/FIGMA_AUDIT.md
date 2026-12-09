# Figma Design Audit

**File:** `B0NxWF7EMbXefskx9MrXlY` — VYDEXIO (read-only session `4b92414c-84c7-46f1-ae1c-256303ae3609`)
**Method:** Figma MCP `whoami` → `get_metadata` per page → `get_metadata` per frame (structure + bounds) →
`get_variable_defs` (tokens) → `get_design_context` (Overview `3:281`, Component library `3:39`).
**Date:** 2026-12-07

## Method limits (read this before trusting any visual claim)

- The auditing model **cannot read images**, so screenshots returned by `get_design_context`/`get_screenshot` were not
  reviewed. Everything below is derived from node metadata, bounds, design-context code, and design variables.
- Colors, sizes, and spacing quoted are from those sources. **Exact pixel appearance (alignment of copy, icon weight,
  shadow presence, hover artwork) is unverified** and flagged per screen as `verify: <node>`.
- Copy strings were not extracted wholesale; only layer names and counts. Do not treat any text in this document as
  final product copy unless it is a layer name shown in Figma.

## Global findings

| Aspect | Finding |
|---|---|
| Pages | 8; only 4 contain app screens (`03`, `04`, `05`, `06`) plus `07` for states |
| Screens | 8 real routes; 108 top-level frames total; 9 dialogs; 6 toast variants |
| Shell | Identical on all screens: 1440×960, sidebar 224, header 72, content 1216×888, inset 32 |
| Theme | Dark is primary. Light exists only for Overview (`3:9844`), Settings (`3:13044`), and one macOS frame (`3:5331`) |
| Colors | 13 semantic tokens + 3 status tints (`#29394A`, `#2B2947`, `#33433D`) whose names are unconfirmed |
| Type | Inter only; 12 sizes from 10–40px; body 14, labels 13, captions 12 |
| Radii | 8 (controls/nav) and 12 (cards/panels); Figma variable only defines `Radius/8` |
| Spacing | Variables only `Space/8`, `Space/16`; observed scale 4/8/12/16/24 |
| Shadows | None in audited code output; depth via surface steps + 1px borders |
| Components | Button (5), Input (3), Badge (6), 20 icons + 8 state icons — all real Figma components/symbols |
| Density | Compact and tool-like: 44px nav, 52px pitch, 13–14px text |
| Responsive | 1440 base, 1280 mac-light, 1024 Windows compact; no mobile/tablet |
| Missing | Onboarding, engine failure, offline, disk-full, duplicate handling, bulk select, license states, full light theme |

---

## 1. Overview — `PAGE 03 — Main Application` / `Overview` / `3:281`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 03 — Main Application |
| 2 | Frame | `Overview` |
| 3 | ID | `3:281` (1440×960) |
| 4 | Purpose | Landing surface: workspace health, quick paste-to-download, counters, recent files |
| 5 | Layout | Shell + `Page content` (`3:364`). Sections: `Local status bar` `3:365`, `Welcome` `3:1233`, `Quick download` `3:1236`, `Download summary` `3:1255`, `Recent activity and workspace` `3:1280` |
| 6 | Sidebar | Wordmark, WORKSPACE overline, 5 primary nav + divider + Settings/Account, storage summary, guest profile |
| 7 | Header | `Page title` `3:344`, `Activity indicator` `3:345` (134×18), theme/bell/account 32×32, window controls 63×24 |
| 8 | Content | Welcome headline (30px), quick-download input with paste + primary action, 3 stat cards, recent-downloads list with media thumbs and a per-row menu, "Designed for your desktop" block |
| 9 | Components | NavItem, StatCard, Input (paste), Button, MediaThumb/MediaRow, FileActionsMenu, LocalStatusBar |
| 10 | Type | 30px headline; 18/19 card titles; 13–14 body/labels; 11–12 meta |
| 11 | Color | Background/Sidebar/Surface/Elevated/Border/Primary/Text/Secondary/Selection/Success |
| 12 | Spacing | 24 section gaps, 16 group gaps, 8 inline, 32 content inset |
| 13 | Interactions | Paste, analyze, open recent, reveal folder, nav, theme toggle, notifications, account menu, window controls |
| 14 | Empty | First launch `3:4293` (outside this page) — no inline empty variant for "no recent downloads" |
| 15 | Loading | Not designed for overview counters |
| 16 | Error | Engine unavailable / storage unreadable — **not designed** |
| 17 | Success | Download completed → toast `3:5048` + row appears in recent |
| 18 | Responsive | 1280 `3:5331`, 1024 `3:5514`, light `3:9844` |
| 19 | Missing | Empty recents, engine-failure banner, skeleton counts, "storage full" warning |
| 20 | Dev | Counters must come from one aggregated command, not 4 queries; recent list shares MediaRow with History |

---

## 2. New Download — `PAGE 03` / `New Download — Analyze` / `3:1348`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 03 |
| 2 | Frame | `New Download — Analyze` |
| 3 | ID | `3:1348` (1440×960) |
| 4 | Purpose | Paste and analyze a media URL, then choose video format or audio conversion |
| 5 | Layout | Shell + `Analyzer introduction` `3:1519`, `Analyze a direct media link` `3:1522`, `Supported media types` `3:1540` |
| 6 | Sidebar | Standard shell; New Download is the active nav item |
| 7 | Header | Standard shell |
| 8 | Content | Intro copy; URL input with paste + Analyze button; format selector surface; supported-types guidance |
| 9 | Components | Input (3 states), Button, Badge, MediaThumb, MediaFormatRow, AudioTargetRow |
| 10 | Type | Headline 30; field label 13/500; helper 12; result titles 18 |
| 11 | Color | Primary for CTA; Border for input; Error for invalid URL; Badge colors for result |
| 12 | Spacing | 32 inset, 24 between intro/input/results, 16 inside cards |
| 13 | Interactions | Paste from clipboard, analyze, cancel analysis, select format, start download, change to audio tab |
| 14 | Empty | Pre-analysis idle state is this frame's default |
| 15 | Loading | `Analyzing media link` `3:3640` (indeterminate progress) |
| 16 | Error | `Unsupported link` `3:3767`, `Unavailable link` `3:3896`, `Permission restricted` `3:4025` |
| 17 | Success | `Analysis complete — Video options` `3:3467`; `— Audio conversion` `3:4154` |
| 18 | Responsive | Not separately designed — **gap** |
| 19 | Missing | Duplicate-URL handling, offline state, size-estimate disclaimer, multi-format batch pick, cancel-to-idle transition |
| 20 | Dev | Analysis is a long request (timeout 120s); must be cancellable; result must never auto-start a download |

---

## 3. Download Queue — `PAGE 03` / `Download Queue` / `3:2434`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 03 |
| 2 | Frame | `Download Queue` |
| 3 | ID | `3:2434` (1440×960) |
| 4 | Purpose | Control active and waiting downloads |
| 5 | Layout | `Page introduction` `3:2636`, `View filters` `3:2646`, `Queue items` `3:2657` |
| 6 | Sidebar | Standard shell |
| 7 | Header | Standard shell; activity indicator reflects active count |
| 8 | Content | Intro + global controls, filter tabs (all/active/waiting/paused/completed), stacked queue rows with thumb, title, meta, progress, speed/ETA, per-row actions |
| 9 | Components | Badge (6 statuses), ProgressBar, MediaThumb, IconButton (pause/resume/cancel/more), QueueActionsMenu `3:10127` |
| 10 | Type | 18 title; 12 meta; 13 action labels; 11 overline for group headers |
| 11 | Color | Primary progress; Warning paused; Success completed; Error failed; Surface rows, Border dividers |
| 12 | Spacing | 16 between rows, 12 row padding, 8 icon gaps |
| 13 | Interactions | Pause/resume/cancel per item, retry failed, clear completed (confirm), pause all/resume all via menu, open file, filter |
| 14 | Empty | **Not designed** — closest is `Queue cleared` `3:9422` (prototype) |
| 15 | Loading | Row-level progress; no app-level skeleton |
| 16 | Error | Row failure + `Download failed` dialog `3:4997` |
| 17 | Success | `Queue completed` `3:8587`; `Download completed` dialog `3:4980` |
| 18 | Responsive | Not designed |
| 19 | Missing | True empty state, bulk multi-select, reorder/drag priority, per-item speed history |
| 20 | Dev | Needs event-driven updates (≤4/s per job) and optimistic pause/cancel with reconciliation; never block UI on cancel |

---

## 4. Download History — `PAGE 03` / `Download History` / `3:2790`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 03 |
| 2 | Frame | `Download History` |
| 3 | ID | `3:2790` (1440×960) |
| 4 | Purpose | Audit trail of every attempt with outcome and file location |
| 5 | Layout | `Page introduction` `3:2992`, `History tools` `3:2996`, `View filters` `3:3006`, `Download history table` `3:3015`, `History footer` `3:3131` |
| 6 | Sidebar | Standard shell |
| 7 | Header | Standard shell |
| 8 | Content | Search field, date/sort menu `3:10112`, type filters, table (thumb, title, source, type, size, status, date, actions), footer count/pagination |
| 9 | Components | Input (search), Badge, Table, MediaThumb, DateSortMenu, EmptyState |
| 10 | Type | 13 table body; 11 header; 12 meta |
| 11 | Color | Secondary for metadata; status colors in badges; Error for failed outcomes |
| 12 | Spacing | 12 row padding; 1px row borders; 16 toolbar gaps |
| 13 | Interactions | Search (debounced), filter by kind/outcome, sort by date/size, open file, remove entry, clear history |
| 14 | Empty | `History — Empty` `3:4472` |
| 15 | Loading | Not designed — use row skeleton |
| 16 | Error | Search with no matches `3:14607` (empty-result, not error) |
| 17 | Success | `History entry removed` `3:11820` |
| 18 | Responsive | Not designed; table must degrade to rows at 1024 |
| 19 | Missing | Pagination design, bulk selection, export, retention controls |
| 20 | Dev | Cursor pagination; `LIKE` escaping; deleting history must not delete files (copy must say so) |

---

## 5. Media Library — `PAGE 03` / `Media Library` / `3:3134`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 03 |
| 2 | Frame | `Media Library` |
| 3 | ID | `3:3134` (1440×960) |
| 4 | Purpose | Browse and manage local media files |
| 5 | Layout | `Page introduction` `3:3336`, `Library tools` `3:3342`, `View filters` `3:3358`, `Media grid` `3:3367`, footer text `3:3466` ("124 files • 18.4 GB on this device • ~/Downl…") |
| 6 | Sidebar | Standard shell |
| 7 | Header | Standard shell |
| 8 | Content | Search, view toggle (grid/list), type filters, media grid with thumbs/duration/title/meta, footer stats |
| 9 | Components | MediaCard/MediaRow, MediaThumb, Badge, FileActionsMenu `3:5084`, EmptyState, view toggle, local preview |
| 10 | Type | 16 card title; 12 meta; 13 toolbar |
| 11 | Color | Surface cards, Border outlines, Primary selection; muted placeholders for missing files |
| 12 | Spacing | 16 grid gap, 12 card padding, 32 inset |
| 13 | Interactions | Search, filter, sort, grid/list, open, reveal, delete (confirm `3:4924`), preview `3:5110` |
| 14 | Empty | `Media Library — Empty` `3:4687` |
| 15 | Loading | Not designed |
| 16 | Error | `Library file deleted` `3:12847`; missing-file row state undefined |
| 17 | Success | File actions toasts `3:10087`, `3:10092` |
| 18 | Responsive | Grid 4→3→2 inferred; unverified |
| 19 | Missing | Missing-file visual, duplicate detection, bulk select, import existing folder, rename |
| 20 | Dev | Index must survive external deletion; never auto-delete rows; thumbnails cached under app cache dir |

---

## 6. Settings — `PAGE 05` / `Settings` / `3:748`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 05 — Settings & Account |
| 2 | Frame | `Settings` (variants: `3:844`, `3:1036`, `3:1132`) |
| 3 | ID | `3:748` (1440×960) |
| 4 | Purpose | Local preferences: processing, storage, folder, legal |
| 5 | Layout | `Page introduction` `3:2007`, `Settings navigation` `3:2010`, `Settings groups` `3:2015`, `Settings actions` `3:2087` |
| 6 | Sidebar | Standard shell |
| 7 | Header | Standard shell |
| 8 | Content | Left settings section list; grouped rows (labels, descriptions, controls); save/reset actions |
| 9 | Components | SettingsGroup, SettingRow, Switch/Select, Input, Button, ChangeFolderDialog `3:4941`, PreferenceOptions `3:13215` |
| 10 | Type | 18 section title; 14 row label; 12 description |
| 11 | Color | Surface groups, Border dividers, Secondary descriptions |
| 12 | Spacing | 16 row padding, 24 between groups |
| 13 | Interactions | Change folder, concurrency, defaults, temp policy, toggles, save, reset, clear temp files |
| 14 | Empty | N/A |
| 15 | Loading | N/A (local reads) |
| 16 | Error | Folder not writable / picker cancelled — **not designed** |
| 17 | Success | `Settings — Saved` `3:1132`, toast `3:10097` |
| 18 | Responsive | Light `3:13044`; compact not designed |
| 19 | Missing | Error for invalid folder, reset confirmation, section for notifications/privacy (section list unverified), per-setting unsaved indicator |
| 20 | Dev | Writes go through prefs store with validation; changing folder must not move files |

---

## 7. Account & License — `PAGE 05` / `Account & License` / `3:940`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 05 |
| 2 | Frame | `Account & License` |
| 3 | ID | `3:940` (1440×960) |
| 4 | Purpose | Show current plan/entitlement; future home of licensing |
| 5 | Layout | `Page introduction` `3:2158`, `Settings groups` `3:2161`, `Account assurance` `3:2229` |
| 6 | Sidebar | Standard shell; guest profile links here |
| 7 | Header | Standard shell |
| 8 | Content | Plan card (Free / local), feature comparison or status rows, assurance/reassurance block about local data |
| 9 | Components | Badge (`Coming soon`), Button, SettingsGroup, StatRow |
| 10 | Type | 18 heading; 14 labels; 12 descriptions |
| 11 | Color | Primary accent on plan; Secondary copy; Success for active |
| 12 | Spacing | 24 group gaps, 16 rows |
| 13 | Interactions | Nav only in MVP; upgrade CTA leads to Pricing (`3:380`) which is informational |
| 14 | Empty | N/A — one static state |
| 15 | Loading | N/A |
| 16 | Error | Not designed (no network in MVP) |
| 17 | Success | N/A |
| 18 | Responsive | Not designed |
| 19 | Missing | Activation, expiry, device limit, sign-in, sync status, sign-out, restore purchase |
| 20 | Dev | Implement `get_entitlement` returning a local static value; no network, no secret storage |

---

## 8. Future Pricing — `PAGE 06` / `Pricing concept — Monthly` / `3:380`

| # | Field | Finding |
|---|---|---|
| 1 | Page | PAGE 06 — Future Pricing |
| 2 | Frame | `Pricing concept — Monthly` (also `Yearly` `3:472`, `Future billing` `3:564`, `Planned availability` `3:656`) |
| 3 | ID | `3:380` (1440×960) |
| 4 | Purpose | Communicate planned plans; explicitly not purchasable in MVP |
| 5 | Layout | Shell + plan cards, monthly/yearly toggle, feature list, availability notice |
| 6 | Sidebar | Standard shell |
| 7 | Header | Standard shell |
| 8 | Content | 3 plan cards (Free/Pro/Lifetime per concept), billing period toggle, feature matrix, "planned availability" notice |
| 9 | Components | PricingCard, Badge (`Coming soon`), Toggle, Button (disabled) |
| 10 | Type | 28–30 plan price; 18 plan name; 12–14 features |
| 11 | Color | Primary border on recommended plan; Secondary text; Badge muted |
| 12 | Spacing | 24 card gaps, 16 inner |
| 13 | Interactions | Toggle period; every purchase CTA **disabled** with "coming soon" explanation |
| 14 | Empty | N/A |
| 15 | Loading | N/A |
| 16 | Error | N/A |
| 17 | Success | N/A |
| 18 | Responsive | Not designed |
| 19 | Missing | Tax/currency handling, legal terms, refund policy — all out of MVP |
| 20 | Dev | Static page; no payment SDK; no network; must not imply a purchasable product (ADR-010) |

---

## Cross-cutting gaps

1. **No onboarding.** First launch is a single Overview variant (`3:4293`) with no permissions/setup flow.
2. **No failure surfaces** for engine crash, disk full, offline, or unwritable folder.
3. **Light theme incomplete** — 3 of 8 screens only.
4. **Responsive only partially designed** — one compact frame, no compact variants for Queue/History/Library.
5. **No bulk selection** despite bulk actions in a menu.
6. **Copy is not final** — layer names are descriptive placeholders in several places (`Page title`, `Total Downloads`).
7. **Status tints unnamed** — `#29394A`, `#2B2947`, `#33433D` need variable definitions or removal.
8. **Motion spec unextracted** — "Typography and motion" section exists on `3:39`.
9. **No error-state component** (the 9 dialogs cover decisions, not runtime failures like write-permission).

## Recommended design follow-ups (before Milestone 2 sign-off)

- Define light-theme variables, or remove the theme toggle from MVP.
- Design the 5 missing states listed in `SCREEN_INVENTORY.md §C` that block Milestones 4–7.
- Name or delete the three unconfirmed tints.
- Provide the motion section values (durations/easing).
- Supply a compact (1024) variant for Queue, History, Library.
