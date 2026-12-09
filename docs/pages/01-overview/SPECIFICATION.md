# 01 · Overview — Specification

## A. Purpose

The first screen after launch. It answers three questions in one glance: *is my workspace healthy*, *what do I do
next*, and *what happened recently*. It is also the fastest path into a download: paste a URL and jump straight into
analysis.

Users: everyone, on every launch. It must be useful when empty (first run) and not become noise when busy.

Problem solved: browser downloads and other tools drop the user into a file list with no status, no next action, and
no sense of whether the app is working.

## B. Figma reference

- Page: `PAGE 03 — Main Application`
- Frame: `Overview` — node `3:281` (1440×960)
- Variants/related: `Overview — First launch` `3:4293`, `Overview light` `3:9844`, macOS light `3:5331`,
  compact Windows `3:5514`
- Shell refs: sidebar `3:282`, header `3:343`, content `3:364`

## C. Layout

| Region | Content |
|---|---|
| Sidebar (224) | Wordmark, WORKSPACE overline, 5 primary nav, divider, Settings, Account, storage summary `3:329`, guest profile `3:335` |
| Header (72) | Page title `3:344`; activity indicator `3:345`; theme, notifications, account icon buttons; window controls |
| Status bar | `Local status bar` `3:365` — one line, persistent |
| Welcome `3:1233` | Headline (30px) + supporting copy |
| Quick download `3:1236` | URL input, paste affordance, primary Analyze action, permission guidance |
| Download summary `3:1255` | Three stat cards: Total / Completed / Active |
| Recent activity `3:1280` | Recent downloads list (thumb, title, meta, per-row menu) + "Open download folder" |

Content inset 32px; sections separated by 24px; the content region scrolls independently of the shell.

## D. Components

See `COMPONENTS.md`. Primary: `QuickDownloadCard`, `StatCard`, `RecentList`, `MediaRow`, `LocalStatusBar`.
All are shared or shell-level — this page must not introduce a second list or card primitive.

## E. Data

Source: one bootstrap call plus two list queries.

```ts
interface OverviewData {
  storage: StorageStats;              // folder bytes, library bytes, free disk
  stats: { total: number; completed: number; active: number };
  recents: LibraryItem[];             // 4–6 items, newest first
  engine: "ready" | "unavailable";
  firstRun: boolean;                  // drives the 3:4293 variant
}
```

Rules: stats must be computed in Rust in a single pass, not by the renderer counting an array. `firstRun` comes from
the absence of both history and library rows, so it self-heals if the user deletes data.

## F. Interactions

Full detail in `INTERACTIONS.md`. Summary: paste/type URL → Analyze (navigates to `02-new-download` with the URL),
open recent file, reveal in folder, open download folder, nav, theme toggle, notifications, account menu.

The pasted URL is **handed to New Download**, not analyzed inline. One analysis code path only.

## G. States

| State | Trigger | Design |
|---|---|---|
| First run | No history, no library | `3:4293` — welcome + permissions explanation, empty recents |
| Normal | Has data | `3:281` |
| Empty recents | History exists, no files | Same frame with an inline empty row (not designed — see gap) |
| Engine unavailable | Sidecar failed handshake | **Not designed** — status bar error + disabled paste (documented deviation required) |
| Storage low | Free < 2 GB | **Not designed** — warning styling on storage summary |
| Loading | Bootstrap in flight | Shell renders; cards show `—`; no spinner takeover |

## H. Integration

| Call | Use |
|---|---|
| `app_bootstrap` | Settings, entitlement, queue snapshot, storage, engine status, firstRun |
| `list_library` (limit 6, newest) | Recent files |
| `start_download` | Only after the user confirms a format on New Download |
| `reveal_in_folder` / `open_file` | Recent item actions |
| `check_for_updates` | Drives update dialog `3:5014` |

Events consumed at shell level: `download:completed` → refresh recents + stats; `engine:status` → status bar.
No direct IPC event subscription inside this route.

## I. Testing

- Unit: stats aggregation formatting, firstRun derivation, storage warning threshold.
- Component: stat card values/empty, recent row variants (video/audio/missing), first-run variant.
- Integration: bootstrap with engine `unavailable` → paste disabled and status bar shows the error.
- E2E: paste valid URL → lands on New Download with the field populated; complete a download → appears in recents.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: renders at 1440 and 1024 without overflow; first-run and normal states both
reachable; no counter is computed in the renderer; every recent row action works or is disabled with a reason.
