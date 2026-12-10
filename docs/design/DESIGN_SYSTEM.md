# Design System

Figma is the visual source of truth. This document describes **system rules** derived from
`PAGE 02 — Design System` (`3:39`), `PAGE 01 — Brand Identity` (`3:243`), and the shared shell geometry measured on
all eight main screens.

## 1. App shell (measured)

Every main screen is a 1440×960 frame composed identically. These numbers are not approximations.

| Region | Bounds | Notes |
|---|---|---|
| Frame | 1440×960 | Base design size |
| Sidebar | x 0, 224×960 | Fixed width, never collapses on desktop |
| Wordmark block | x16 y16, 192×64 | Mark 30×30 at x0/y17, wordmark text 88×29 at x40 |
| Workspace label | x16 y88, 192×32 | "WORKSPACE" overline |
| Nav rows | x16, 192×44, pitch 52 | y128 → 180 → 232 → 284 → 336 |
| Divider | x16 y388, 192×1 | Before the secondary group |
| Settings nav | x16 y397, 192×44 | |
| Account nav | x16 y449, 192×44 | Last primary nav item |
| Local workspace panel | x16 y501, 192×443 | Storage summary + guest profile pinned to the bottom |
| Storage summary | 192×103 | Inside local panel |
| Profile / Guest | 192×56 | Bottom edge of sidebar |
| Main workspace | x224, 1216×960 | |
| Window header | 1216×72 | Page title x32 y25 (h21); right cluster starts x827 |
| Header right cluster | 32×32 icon buttons at x977, x1025, x1073 | Activity indicator 134×18 at x827; window controls 63×24 at x1121 |
| Page content | y72, 1216×888 | Scroll container; content inset 32 |

**Implication:** the shell is a fixed two-column layout with a 224px rail and a 72px header. Only the content region
scrolls. Do not introduce a collapsible rail, floating header, or centered content column — none of that exists.

## 2. Layout rules

- **Content inset:** 32px left/right inside `Page content`, matching the header's x=32 title.
- **Vertical rhythm:** section gaps 24px, intra-section gaps 16px, dense row gaps 8px, tight gaps 4px.
- **Grid:** cards align to the 1216px content width minus 64px inset = **1152px usable**. Library grid derives column
  count from a ~232px minimum tile (verify against `3:3367`).
- **Density:** rows are compact (44px nav, ~56px list rows). This is a dense professional tool, not a consumer app.
- **Scrollbars:** thin, `--color-border` thumb on transparent track; never reserve layout width.

## 3. Surfaces and depth

The design does **no shadows** in the audited main screens. Depth comes from:

1. Background `#11141C` (canvas)
2. Sidebar `#151925` (one step lighter, separated by a 1px border)
3. Surface `#1B202B` (cards, panels)
4. Elevated `#232A38` (secondary buttons, popovers, hovered cards)
5. Selection `#2A2545` (active nav, selected rows)

Border color `#303747` separates all of the above. Dialogs and menus are expected to sit on `Elevated` with a border;
confirm whether an overlay scrim exists in `3:4907`.

## 4. Component state model

Every interactive component must define: `default`, `hover`, `focus-visible`, `active`, `disabled`, plus the
domain states below. Figma documents these for Button (5) and Input (3); the rest are inferred and must be confirmed.

| Domain state | Visual language (from Figma badges) |
|---|---|
| Waiting | Neutral/border badge |
| Downloading | Primary-tinted badge + progress |
| Paused | Warning `#F4B860` |
| Completed | Success `#36C991` |
| Failed | Error `#F16C75` |
| Coming soon | Muted/secondary |

Badges: `Status=Downloading | Completed | Paused | Failed | Waiting | Coming soon` (`3:102`–`3:112`).

## 5. Focus and keyboard

- Focus ring: 2px `--color-primary` with 2px offset; never `outline: none` without a replacement.
- Nav is a roving-tabindex list; `Enter`/`Space` activate.
- Dialogs trap focus, restore on close, close on `Esc`; destructive dialog focuses the **cancel** action.
- Global shortcuts (to be confirmed against the prototype): `Cmd/Ctrl+N` new download, `Cmd/Ctrl+V` paste,
  `Cmd/Ctrl+K` search, `Space` pause/resume selected queue item, `Delete` with confirm.

## 6. Feedback patterns

| Pattern | Where | Rule |
|---|---|---|
| Inline status bar | "Local status bar" under the header on every main screen | Persistent, one line, shows workspace/engine state — never a toast |
| Toasts | `3:5048` (1440×192 board) | Transient confirmations; bottom-right; auto-dismiss 4 s; max 3 stacked |
| Dialogs | 9 defined frames, 480px wide, 261–325px tall | Blocking decisions only, never informational |
| Empty states | History `3:4472`, Library `3:4687` | Explain the next action, one primary CTA |
| Progress | Queue rows | Determinate bar + percent + speed + ETA; indeterminate only for analysis |

Copy tone: literal and calm ("Unsupported link", "Permission restricted"). No exclamation marks, no marketing voice
inside the app chrome.

## 7. Iconography

24×24, 1.5–2px stroke, `currentColor`, exported from Figma as SVG. Icons appear at 24px in the sidebar and media rows,
32px hit targets in the header. Never mix filled and outline styles within a screen.

## 8. Responsive behavior

Only three sizes are designed:

| Frame | Intent |
|---|---|
| 1440×960 | Base desktop |
| 1280×800 (`3:5331`, macOS light) | Smaller laptop window |
| 1024×768 (`3:5514`, Windows compact) | Minimum supported window |

Rules to implement: sidebar stays 224px; header right-cluster collapses the activity indicator below 1200px; content
inset reduces 32 → 24 → 16; grid columns 4 → 3 → 2. Minimum window 1024×768; below that, scroll rather than reflow.
macOS keeps its native traffic lights and renders no duplicate header cluster; Windows/Linux draw the 63×24 caption
cluster from `3:362` (ADR-013).

**Gap:** the 1024 compact frame is Windows-titled but there is no documented macOS compact variant; treat 1024 as a
platform-neutral minimum and verify with `3:5514`.

## 9. What this system deliberately avoids

- No gradients, glassmorphism, or neon glow.
- No oversized marketing typography inside the app shell.
- No rounded-everything: radius is 8 or 12 only.
- No color used decorationally — every color carries semantic meaning.
- No duplicated components per platform; the OS only changes window controls and fonts fallback.

## 10. Deviations

Any deviation from Figma must be recorded in `DECISIONS.md` with the reason and the affected frames. "It looked better"
is not a reason.
