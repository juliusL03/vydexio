# Design Tokens

Source: Figma file `B0NxWF7EMbXefskx9MrXlY`, variables returned by `get_variable_defs` on frame `3:281`,
palette confirmed on `PAGE 02 — Design System` frame `3:39`. Values are normative — do not round or "improve" them.

## Color — semantic (dark, default theme)

| Token | Hex | Figma source | Usage |
|---|---|---|---|
| `--color-background` | `#11141C` | `Background` | App canvas behind the main workspace |
| `--color-sidebar` | `#151925` | `Sidebar` | Sidebar surface |
| `--color-surface` | `#1B202B` | `Surface` | Cards, panels, table rows |
| `--color-elevated` | `#232A38` | `Elevated` | Secondary buttons, menus, hovered cards |
| `--color-border` | `#303747` | `Border` | 1px separators, input borders, card outlines |
| `--color-primary` | `#7967F8` | `Primary` | Primary actions, active nav, progress fill |
| `--color-primary-hover` | `#9385FF` | `Hover` | Primary hover state |
| `--color-selection` | `#2A2545` | `Selection` | Active nav row background, selected list row |
| `--color-text` | `#F5F6FA` | `Text` | Primary text and icon strokes |
| `--color-text-secondary` | `#9DA5B5` | `Secondary` | Labels, metadata, inactive icons |
| `--color-success` | `#36C991` | `Success` | Completed badge, positive confirmations |
| `--color-warning` | `#F4B860` | `Warning` | Paused / estimate / caution |
| `--color-error` | `#F16C75` | `Error` + `Danger` button | Failed badge, destructive actions |
| `--color-thumb` | `#29394A` | Media preview fill (`3:3370`, `3:9298`) | Media thumbnails (added Sprint 5) |

Observed one-off pairs in design context (`#29394A`, `#2B2947`, `#33433D`) appeared to be badge/status tints.
**Resolved in Sprint 3:** the Badge component (`3:114`) draws a flat `Elevated` pill and colours only the label and
dot — `Hover` for Downloading/Coming soon, `Success`, `Warning`, `Error`, `Secondary` for the rest. `#2B2947` and
`#33433D` are **not** tokens and are not used. Do not hardcode them without a recorded decision.
**Resolved in Sprint 5:** `#29394A` is not a badge tint — it is the media preview fill measured on the Library card
(`3:3370`) and History row (`3:9298`). It is now the `--color-thumb` token (`bg-thumb`), used only by `MediaThumb`.

## Color — semantic (light)

Light-mode variables were read (read-only) with `get_variable_defs` on Figma frames `3:5331`, `3:9844` and `3:13044`.
They override the dark tokens via `:root[data-theme="light"]` in `src/styles/tokens.css`.
`Warning`, `Error` and `Thumb` have **no light-mode Figma variables**; their values below are derived for legibility
on light surfaces and are documented here as intentional deviations.

| Token | Hex | Figma source | Usage |
|---|---|---|---|
| `--color-background` | `#F5F6FA` | `Background` (`3:5331`) | App canvas behind the main workspace |
| `--color-sidebar` | `#ECEEF5` | `Sidebar` | Sidebar surface |
| `--color-surface` | `#FFFFFF` | `Surface` | Cards, panels, table rows |
| `--color-elevated` | `#E6E9F2` | `Elevated` | Secondary buttons, menus, hovered cards |
| `--color-border` | `#D2D7E3` | `Border` | 1px separators, input borders, card outlines |
| `--color-primary` | `#7967F8` | `Primary` | Primary actions, active nav, progress fill |
| `--color-primary-hover` | `#6654DC` | `Hover` | Primary hover state |
| `--color-selection` | `#E9E4FF` | `Selection` | Active nav row background, selected list row |
| `--color-text` | `#182033` | `Text` | Primary text and icon strokes |
| `--color-text-secondary` | `#566176` | `Secondary` | Labels, metadata, inactive icons |
| `--color-success` | `#16845C` | `Success` (`3:9844`, `3:13044`) | Completed badge, positive confirmations |
| `--color-warning` | `#A86400` | **Derived** (no light Figma variable) | Paused / estimate / caution |
| `--color-error` | `#C03543` | **Derived** (no light Figma variable) | Failed badge, destructive actions |
| `--color-thumb` | `#DCE2EF` | **Derived** (no light Figma variable) | Media thumbnails (`bg-thumb`) |

Dark remains the default (`Settings.theme = "dark"`). The header sun button and the Settings Theme selector both call
`ThemeProvider.setTheme`, which persists `dark | light | system` via `update_settings` and applies the resolved mode to
`document.documentElement.dataset.theme`. `system` follows `prefers-color-scheme` live.

## Typography

Family: **Inter** throughout (`Inter:Regular`, `Inter:Medium`, `Inter:Semi_Bold`, `Inter:Bold`).
Line height: `1.5` on body/label text; display sizes use tighter leading in the design-context output.

Measured size occurrences across the Overview frame and the component library:

| Size | Observed use | Suggested token |
|---|---|---|
| 40px | Library scale display (design system board) | `--text-display` |
| 30px | Page headline (Welcome / analyzer intro) | `--text-h1` |
| 28px | Board section titles | `--text-h2` |
| 20px | Section headings | `--text-h3` |
| 19px | Card title variant | `--text-h4` |
| 18px | Card/row titles | `--text-title` |
| 16px | Emphasized body | `--text-body-lg` |
| 14px | Body default | `--text-body` |
| 13px | Buttons, nav labels, dense rows | `--text-label` |
| 12px | Metadata, badges, captions | `--text-caption` |
| 11px | Table headers, overlines | `--text-overline` |
| 10px | Micro labels (design-system annotations) | `--text-micro` |

**Added in Sprint 4:** `--text-dialog-title` 22px (dialog titles) and `--text-empty-title` 24px (empty-state
titles), both with 1.5 leading.

Weights: 400 (Regular) dominates, 500 (Medium) for labels, 600 (SemiBold) for buttons and headings, 700 (Bold) sparingly.

**Verified at implementation (Sprint 2):** Page title is 14px/600 (`3:344`); nav labels are 14px/500 (`3:292`);
the wordmark is 19px/700 (`3:289`); the WORKSPACE overline is 10px/600 (`3:291`); storage summary title 12px/500 and
meta 11px/400 (`3:333`/`3:334`); guest profile 12px/500 + 10px/400 (`3:340`/`3:341`); status bar 10px/600 + 10px/400
(`3:366`/`3:367`).

**Verified at implementation (Sprint 3):** Button labels are 13px/600 (`3:84`–`3:92`); Select text is 13px/400
(`3:221`); Badge labels are 12px/500 (`3:114`). Input text is 14px/400 (`3:95`), matching Body. The 13px token is
therefore in active use by Button and Select, and the 12px token by Badge.

**Verified at implementation (Sprint 5):** Media card title 13px/500 and meta/date 11px/400 (`3:3375`, `3:3381`);
"Local file" 10px/400 `Success`. History row title 13px/500, source 11px `Secondary`, data columns 11px (`3:9297`).
Table header labels 11px/500 uppercase. Stat card value 30px/600 (reuses `--text-h1`), label 13px, caption 12px
(`3:1256`).

## Spacing

Figma variables expose only `Space/8` and `Space/16`. Observed gaps add the rest of the scale: **4, 8, 12, 16, 24**.
Use a 4px base grid.

| Token | Value | Use |
|---|---|---|
| `--space-1` | 4px | Icon–label gap, badge padding |
| `--space-2` | 8px | Default element gap (most common in the design) |
| `--space-3` | 12px | Card inner padding (small) |
| `--space-4` | 16px | Standard padding, section gaps |
| `--space-6` | 24px | Page padding, card padding (large) |
| `--space-8` | 32px | Content inset from header (x=32 measured) |

## Radius

Figma exposes `Radius/8`. Observed larger radius on cards is **12px**.

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 6px | Badges, small chips (verify) |
| `--radius-md` | 8px | Buttons, inputs, nav rows, media thumbnails |
| `--radius-lg` | 12px | Cards, panels, menus, toasts |
| `--radius-dialog` | 16px | Dialogs (added in Sprint 4) |
| `--radius-full` | 999px | Avatars, pills |

**Media note (Sprint 5):** the measured card preview (`3:3370`) and row preview (`3:9298`) use an **8px** radius, not
the 12px written in the page spec. `MediaThumb` follows the Figma value.

## Elevation

No drop shadows appear in the design-context output for the Overview or the component library — the design uses
**surface lightness + 1px borders** instead of shadows. Menus/dialogs are the likely exception (`3:4907`, `3:5084`);
confirm before adding any shadow token. Default position: `--shadow-none` with borders.

## Motion

The component library has a "Typography and motion" section but its values were not extracted in this pass.
Until documented: durations 120 ms (hover), 180 ms (dialogs), 240 ms (page transitions); easing `cubic-bezier(.2,0,0,1)`.
Any deviation must be replaced with the real Figma values before Milestone 2 sign-off.

## Iconography

**28** outline icons, 24×24 viewBox, 1.7px stroke, emitted with `stroke="currentColor"` at module scope:

`arrow, bell, check, chevron, copy, download, file, folder, grid, history, home, library, link, list, menu-more,
music, pause, play, plus, refresh, search, settings, shield, sun, trash, user, warning, x`

The Figma exports hardcode `stroke="#9DA5B5"` and carry an inline `style` attribute; `Icon` rewrites both once so
Tailwind colour utilities work and the strict CSP (`style-src 'self'`) stays valid. Export as SVG from Figma with
`stroke` preserved; never redraw. The `link` export contains a fixed `clipPath id` — harmless, noted in
`COMPONENT_CATALOG.md`. Supported sizes are 16, 18, 20, 24 (default), 32 and 40px; Sprint 4 added 32/40 for dialog
headings and empty states.

## Sprint 6 usage note (Overview)

**No new tokens.** The Overview composes existing tokens only. Verified usage: `--color-surface` for the quick-download
card, stats cards and workspace card; `--color-border` for their 1px outlines; `--color-elevated` for the URL input and
the recent-row hover; `--color-selection` for the active row; `--color-thumb` for the 64×44 recent thumbnails;
`--color-primary` for Analyze and the primary stat icon; `--color-text`/`--color-text-secondary` for the type scale;
`--radius-lg` for cards and the inline empty state; `--spacing-2/3/4/6/8` for the measured gaps. Type sizes stay on the
existing scale (30px welcome headline, 24px stat value, 14px body, 12px captions). The two remaining recents tints
(`#2B2947`, `#33433D`) are still unnamed and unused.

## Sprint 7 usage note (New Download)

**No new tokens.** Analysis states compose the existing palette: `--color-surface` + `--color-border` for every panel,
`--color-elevated` for the selected radio row and the inactive tab/`Change location`, `--color-selection` for the
`Recommended`/`No conversion` chips, `--color-primary` for the selected row outline/check, the sweep bar and the
Download action, `--color-success` for the `LINK ANALYZED SUCCESSFULLY` overline, `--color-warning` for no-audio and
lossy warnings, `--color-error` for inline failure text, `--color-thumb` for the 248×144 preview. Type reuses the
existing scale (28px page intro, 22px `--text-dialog-title` result title, 20px card headline, 14px body, 13px labels,
12px captions). The only new visual mechanism is `.vy-analyze-bar`, a static 50%-width fill animated by
`vy-analyze-sweep` (1.4 s, infinite, `--ease-out-brand`), disabled by the existing `prefers-reduced-motion` rule.
Adding it to `@layer components` keeps CSP `style-src 'self'` valid — no inline styles.

## Tailwind v4 mapping

```css
/* src/styles/tokens.css */
@theme {
  --color-background: #11141C;
  --color-sidebar: #151925;
  --color-surface: #1B202B;
  --color-elevated: #232A38;
  --color-border: #303747;
  --color-primary: #7967F8;
  --color-primary-hover: #9385FF;
  --color-selection: #2A2545;
  --color-text: #F5F6FA;
  --color-text-secondary: #9DA5B5;
  --color-success: #36C991;
  --color-warning: #F4B860;
  --color-error: #F16C75;
  --color-thumb: #29394A;

  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;

  --spacing-1: 4px;  --spacing-2: 8px;  --spacing-3: 12px;
  --spacing-4: 16px; --spacing-6: 24px; --spacing-8: 32px;

  --radius-sm: 6px; --radius-md: 8px; --radius-lg: 12px; --radius-dialog: 16px;
}

/* Light overrides — see "Color — semantic (light)" above */
:root[data-theme="light"] {
  --color-background: #F5F6FA;
  --color-sidebar: #ECEEF5;
  --color-surface: #FFFFFF;
  --color-elevated: #E6E9F2;
  --color-border: #D2D7E3;
  --color-thumb: #DCE2EF;
  --color-primary: #7967F8;
  --color-primary-hover: #6654DC;
  --color-selection: #E9E4FF;
  --color-text: #182033;
  --color-text-secondary: #566176;
  --color-success: #16845C;
  --color-warning: #A86400;
  --color-error: #C03543;
}
```

Tailwind v4 generates `bg-background`, `text-text-secondary`, `gap-4`, `rounded-lg` from these. `src/styles/tokens.css`
is the implementation copy; keep the two in sync. There is **no automated drift check yet** — a
`scripts/verify-tokens.ts` comparison remains a future hardening task, and until it exists a mismatch is a review
defect.
