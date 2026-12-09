# Screen Inventory

Verified against Figma file `B0NxWF7EMbXefskx9MrXlY` via `get_metadata` on all 8 pages.
**Nothing in this file is invented.** Frames listed here exist in the file; sections marked *missing* explicitly do not.

Pages in the file:

| # | Page | Node | Role |
|---|---|---|---|
| 00 | Master Overview | `16:11767` | Presentation board of all seven pages — not a screen |
| 01 | Brand Identity | `0:1` | Brand board — not a screen |
| 02 | Design System | `3:2` | Component library — not a screen |
| 03 | Main Application | `3:3` | The 5 core screens + responsive variants |
| 04 | Download States | `3:4` | State matrix for analysis/download/dialog/toast — not new screens |
| 05 | Settings & Account | `3:5` | Settings + Account screens |
| 06 | Future Pricing | `3:6` | Concept screens, explicitly future |
| 07 | Interactive Prototype | `3:7` | 60 state frames — interaction exploration |

---

## A. Existing designed screens (shippable, `PAGE 03` / `PAGE 05` / `PAGE 06`)

| # | Screen | Frame | Node | Size | Doc folder |
|---|---|---|---|---|---|
| 01 | Overview | `Overview` | `3:281` | 1440×960 | `docs/pages/01-overview` |
| 02 | New Download | `New Download — Analyze` | `3:1348` | 1440×960 | `docs/pages/02-new-download` |
| 03 | Download Queue | `Download Queue` | `3:2434` | 1440×960 | `docs/pages/03-download-queue` |
| 04 | Download History | `Download History` | `3:2790` | 1440×960 | `docs/pages/04-download-history` |
| 05 | Media Library | `Media Library` | `3:3134` | 1440×960 | `docs/pages/05-media-library` |
| 06 | Settings | `Settings` | `3:748` | 1440×960 | `docs/pages/06-settings` |
| 07 | Account & License | `Account & License` | `3:940` | 1440×960 | `docs/pages/07-account-license` |
| 08 | Future Pricing | `Pricing concept — Monthly` | `3:380` | 1440×960 | `docs/pages/08-future-pricing` |

Responsive variants (not separate routes):

| Frame | Node | Size | Note |
|---|---|---|---|
| `1280 × 800 · macOS · Light` | `3:5331` | 1280×800 | Light theme reference |
| `1024 × 768 · Windows · Compact` | `3:5514` | 1024×768 | Minimum supported window |

---

## B. Documented states (partially designed — same routes, different state)

### B1. New Download / analysis — `PAGE 04`

| State | Frame | Node | Maps to |
|---|---|---|---|
| Analyzing | `Analyzing media link` | `3:3640` | `loading` |
| Video result | `Analysis complete — Video options` | `3:3467` | `ok` + video formats |
| Audio result | `Analysis complete — Audio conversion` | `3:4154` | `ok` + audio targets |
| Unsupported | `Unsupported link` | `3:3767` | `unsupported` |
| Unavailable | `Unavailable link` | `3:3896` | `unavailable` |
| Permission restricted | `Permission restricted` | `3:4025` | `restricted` |

Prototype-only additional states: `URL pasted` `3:8081`, `Media preview` `3:5991`.

### B2. Queue — `PAGE 07`

| State | Node |
|---|---|
| Queue paused | `3:8198` |
| Queue resumed | `3:8419` |
| Queue completed | `3:8587` |
| Queue cleared | `3:9422` |
| Queue cancelled | `3:9633` |
| Queue actions menu | `3:10127` |

### B3. History — `PAGE 07`

| State | Node |
|---|---|
| Empty (designed on `PAGE 04`) | `3:4472` |
| Search | `3:8801` |
| Audio filter | `3:9012` |
| Video filter | `3:11609` |
| Search + video filter | `3:14515` |
| Search, no audio matches | `3:14607` |
| Entry removed | `3:11820` |
| Sort: oldest first | `3:12031` |
| Sort: largest first | `3:12242` |
| Date/sort menu | `3:10112` |

### B4. Library — `3:4` and `3:7`

| State | Node |
|---|---|
| Empty (PAGE 04) | `3:4687` |
| List view | `3:9223` |
| Audio filter | `3:12453` |
| Search | `3:12650` |
| File deleted | `3:12847` |
| Local media preview | `3:5110` (PAGE 04) / `3:6669` (PAGE 07) |
| File actions menu | `3:5084` |

### B5. Settings — `PAGE 05` + `PAGE 07`

| State | Node |
|---|---|
| Processing & storage | `3:844` |
| Download folder | `3:1036` |
| Saved confirmation | `3:1132` |
| Light theme | `3:13044` |
| Preference options menu | `3:13215` |

### B6. Overview — `PAGE 04` / `PAGE 07`

| State | Node |
|---|---|
| First launch | `3:4293` |
| Light theme | `3:9844` |

### B7. Dialogs (9) — `PAGE 04` (duplicated on `PAGE 07`)

| Dialog | PAGE 04 | PAGE 07 | Size |
|---|---|---|---|
| Confirm cancel download | `3:4907` | `3:9975` | 480×261 |
| Confirm delete file | `3:4924` | `3:9986` | 480×261 |
| Change download folder | `3:4941` | `3:9997` | 480×325 |
| Unsupported link | `3:4963` | `3:10011` | 480×261 |
| Download completed | `3:4980` | `3:10022` | 480×261 |
| Download failed | `3:4997` | `3:10033` | 480×261 |
| Update available | `3:5014` | `3:10044` | 480×261 |
| Permission/source restriction | `3:5031` | `3:10055` | 480×261 |

### B8. Toasts / notifications — `3:4`, `3:7`

`Toast notifications` `3:5048`; prototype variants: `Notifications` `3:10082`, `Folder opened` `3:10087`,
`Default app opened` `3:10092`, `Preferences saved` `3:10097`, `Temporary files cleared` `3:10102`,
`Legal information` `3:10107`.

### B9. Account — `PAGE 05`

Single frame `Account & License` `3:940`. No activation, expiry, or error state designed.

### B10. Pricing — `PAGE 06`

`Pricing concept — Monthly` `3:380` · `Pricing concept — Yearly` `3:472` ·
`Future billing management` `3:564` · `Planned availability` `3:656`.
Prototype mirrors: `3:7345`, `3:7549`, `3:7753`, `3:7845`.

---

## C. Missing screens (verified absent — must be designed before implementation)

These were searched for and **do not exist** as frames:

| Missing | Why it matters | Suggested doc |
|---|---|---|
| First-run onboarding / permissions explainer | Only "Overview — First launch" (`3:4293`) exists; no multi-step setup or folder-permission flow | new `00-onboarding` |
| Engine unavailable / recovery screen | Sidecar can fail; no designed state | state of `01-overview` |
| Disk-full / write-permission error | Only generic dialogs exist | state of `02`/`03` |
| Offline / network-lost state | Not designed | state of `02` |
| Duplicate-file detected | Not designed; collision policy undefined visually | state of `02` |
| Library "import existing folder" | Not designed | future |
| Bulk selection toolbar | `Queue actions` menu exists, but no multi-select UI | state of `03`/`05` |
| Keyboard shortcuts help | Not designed | future `09-help` |
| About / full legal screen | Only a `Legal information` toast | state of `07` |
| License activation / expiry / device-limit | Account screen has no such states | future `07` |
| Update download progress / failure | Only "update available" dialog | state of `01` |
| Light theme for all screens | Only Overview + Settings have light frames | design task |
| Windows-compact variants for every screen | Only one compact frame exists | design task |

---

## D. Proposed future screens (not in Figma, not MVP)

Explicitly proposed, not discovered: Onboarding (3 steps), Help & Shortcuts, About & Diagnostics,
License Management, Billing/Invoices, Team Workspace, Scheduled Downloads, Watch Folder.
Each needs its own Figma design before any implementation doc is written.

---

## E. Prototype page (`3:7`) — how to use it

60 frames. It is **interaction exploration, not additional product surface**. Use it to answer "what happens when…"
for the 8 real screens; do not create routes for its frames. Notable ones not listed above:
`Overview` `3:5729`, `New Download` `3:5860`, `Analysis loading` `3:5934`, `Audio options` `3:6088`,
`History` `3:6353`, `Media Library` `3:6520`, `Settings` `3:6733`, `Account & License` `3:6966`,
`Change download folder` `3:7074`, `Settings saved` `3:7217`, `Overview light` `3:9844`.
