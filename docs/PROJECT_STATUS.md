# Project Status

> Update at the end of every milestone. Keep it short and current.

**Last updated:** 2026-12-11
**Phase:** **Sprint 3 complete** (UI primitives, M2) · Sprint 4 next

## Figma access

| Check | Result |
|---|---|
| MCP server | `figma` → `https://mcp.figma.com/mcp`, configured in project `opencode.json` |
| Auth | `whoami` — `julius legaspi`, Team plan, **Full** seat, `code_layers_enabled: true` |
| File | `B0NxWF7EMbXefskx9MrXlY` (VYDEXIO), read-only sessions `4b92414c-…` (Sprint 0) and `9f79f9ca-…` (Sprint 3) |
| Pages | 8 · **108 top-level frames** · 8 real screens · 9 dialogs |
| Writes | None. The file was not modified. |

## Completed documentation

- [x] `AGENTS.md`, `docs/README.md`
- [x] `product/PRODUCT_OVERVIEW.md`
- [x] `IMPLEMENTATION_RULES.md`, `DECISIONS.md` (ADR-001…012), `CHANGELOG.md`
- [x] `templates/PAGE_IMPLEMENTATION_PROMPT.md`
- [x] `architecture/` — TECH_STACK, SYSTEM_ARCHITECTURE, PROJECT_STRUCTURE, DATA_FLOW, SECURITY, DATABASE_DESIGN, INTEGRATION_CONTRACTS
- [x] `design/` — FIGMA_AUDIT, SCREEN_INVENTORY, DESIGN_SYSTEM, DESIGN_TOKENS, COMPONENT_CATALOG
- [x] `roadmap/IMPLEMENTATION_ROADMAP.md` (Milestones 0–11)
- [x] `roadmap/SPRINT_PLAN.md` (18 one-week sprints, cut lines, risk register)
- [x] Page specs — 8 screens × 4 files (32 files)

## Approved architecture decisions

ADR-001 Tauri 2 · ADR-002 Python sidecar over stdio JSON-RPC · ADR-003 Rust owns SQLite ·
ADR-004 store vs DB split · ADR-005 capability allowlist · ADR-006 authorized sources only ·
ADR-007 Tailwind v4 tokens from Figma · ADR-008 TanStack Query + Zustand · ADR-010 no payments in MVP.

**ADR-009 (FFmpeg licensing)** is **Approved** — GPL build for private, non-distributed builds; supersede it before any
public distribution. **ADR-011** (unsigned artifacts) and **ADR-012** (Windows built in CI) are also approved.

## Current implementation milestone

**Milestone 1 — Sprint 2 complete (2026-12-10).** The full shell is implemented: measured sidebar (wordmark, nav,
storage, guest profile), 72px header with activity + icon buttons + platform controls, persistent local status bar,
scrollable page container, roving-tabindex keyboard nav, and the responsive 1440/1280/1024 insets. No domain feature
behaviour exists yet; the activity count and engine copy are presentational until `app_bootstrap` (Sprint 6).

**Milestone 2 — Sprint 3 complete (2026-12-11).** The Tier 0 primitives now exist under `src/components/ui/`: `Icon`
(28 Figma exports), `Button`, `Input`, `Badge`, `Switch`, `Select`, `Checkbox` (inferred), `Tooltip` (inferred) and
`ProgressBar`, each with state tests. A dev-only `/dev/components` gallery renders the palette, type scale and every
variant; `import.meta.env.DEV` lets Rollup drop the page from production builds. No page uses the primitives yet —
Sprint 4 adds overlays and feedback, then Sprint 5 begins composing screens.

**Sprint cadence:** 18 one-week sprints at 25–30 focused hours each. Projected v1.0-rc1 ≈ week of 2027-04-05
(mid-April 2027 with the holiday buffer). Cut lines and the full breakdown are in `roadmap/SPRINT_PLAN.md`.

## Sprint 1 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, type-checked rules) |
| `pnpm test` | pass — 4/4 (`AppShell` regions, nav order, routing, unknown-route fallback) |
| `pnpm build` | pass — Vite 8 production build; emitted CSS contains the Figma token values |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| `pnpm tauri dev` | launched; Vite ready and Rust binary ran |
| Debug bundle window geometry | `inner_size=2880×1920`, `scale=2.0` → **1440×960 logical**, matching the design frame |
| Capabilities | `core:default`, `dialog:default`, `store:default`, `opener:default` only — no shell |
| GitHub Actions `ci` workflow | **green** on `main` for the Sprint 2 commit (`1be7fd0`); both jobs pass — run [48483954746](https://github.com/juliusL03/vydexio/actions/runs/48483954746) |
| Remote | `juliusL03/vydexio`, **private**, `main` tracking `origin/main` |

## Sprint 2 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, zero warnings) |
| `pnpm test` | pass — **9/9** (regions, Figma nav order, header/status copy, routing, roving arrows + Space, unknown route, shell snapshot, Windows controls, macOS-native controls) |
| `pnpm build` | pass — Vite 8 production build (66 modules, CSS 20.0 kB) |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| Icons | 11 real Figma SVGs in `src/assets/icons/` (nav, header, folder, mark); strokes rewritten to `currentColor` at module scope |
| Capabilities | added `core:window:allow-close/minimize/toggle-maximize` for the Windows control cluster; still no shell/fs/http |
| Responsive | inset `px-4 xl:px-6 min-[1440px]:px-8`; activity indicator hidden below 1200px; `minmax(0,1fr)` prevents horizontal overflow |
| Snapshot | `src/components/shell/__snapshots__/AppShell.test.tsx.snap` |

## Sprint 3 evidence (verified)

| Check | Result |
|---|---|
| `pnpm typecheck` | pass (`tsc --noEmit`, TS 6 strict) |
| `pnpm lint` | pass (ESLint 10, zero warnings) |
| `pnpm test` | pass — **48/48 across 11 files** (Icon, Button, Input, Badge, Switch, Select, Checkbox, Tooltip, ProgressBar, gallery, shell) |
| `pnpm build` | pass — Vite 8 production build; CSS **26.17 kB** (gzip 6.21), JS **300.50 kB** (gzip 92.77) |
| Gallery exclusion | `Component gallery`, its section copy and all variant text are **absent** from `dist/assets/*.js`; only the route-title string remains |
| `cargo fmt -- --check` | pass |
| `cargo clippy --all-targets -- -D warnings` | pass |
| Icons | 28 real Figma SVGs in `src/assets/icons/`; strokes rewritten to `currentColor`, inline styles stripped at module scope |
| Primitives | `src/components/ui/{icon,button,input,badge,switch,select,checkbox,tooltip,progress}/` + `cx.ts`, one test file each |
| Gallery | `src/routes/dev-components/` wired behind `import.meta.env.DEV`; reachable at `#/dev/components` and printed by `scripts/dev.sh` |
| Progress styling | `.vy-progress` in `@layer components` (`global.css`) — native `<progress>`, no inline styles, CSP intact |
| Dependencies | **No new runtime packages.** No `class-variance-authority`; variants are typed records + `cx()` |

## Environment — verified 2026-12-09

| Tool | Version | Source |
|---|---|---|
| Rust | `1.100.1` (2026-11-25) | rustup, `~/.cargo/bin` |
| cargo / rustup | `1.100.1` / `1.29.3` | rustup |
| Node | `24.23.0` (LTS) | fnm; pinned in `.node-version` |
| pnpm | `10.30.3` | pre-existing |
| Python | `3.12.16` | Homebrew `python@3.12` |
| FFmpeg / ffprobe | `9.1` (`GPL-3.0-or-later`) | Homebrew |
| macOS SDK | `26.2` | Command Line Tools |
| Signing tools | `codesign`, `notarytool`, `stapler`, `hdiutil` | system + CLT |
| Xcode | **not installed — not required** (ADR-011) | — |

Regenerate this table at any time with `scripts/setup-dev.sh`.

## Blockers

**None.** Sprint 1 gaps (no remote, no commit) are closed by this milestone's push.

| # | Remaining gap | Impact | Owner |
|---|---|---|---|
| 1 | Pixel-level Figma verification not done | Milestone 2 sign-off needs a human/image-capable pass | Design review |
| 2 | Disk free ~20 GiB; Rust `target/` is large | Local release builds may run out of space | Dev env — `cargo clean` between milestones |
| 3 | Windows still uses native decorations while the header draws the designed cluster | Duplicate caption buttons until the S17 packaging pass | Sprint 17 |
| 4 | `Checkbox` and `Tooltip` are inferred (no Figma node) | Visual drift risk when a designed screen first uses them | Sprint 4/9 review |

## Known limitations of the audit

- The audit model **cannot read images**. Screenshots from `get_design_context`/`get_screenshot` were not reviewed.
  The audit is structural + token-based. **Pixel verification is outstanding** and must be done by a human or an
  image-capable model before Milestone 2 sign-off.
- Exact prices/plan copy on `PAGE 06` were not extracted; specs require reading them verbatim from Figma.
- Motion values ("Typography and motion" section) were not extracted.
- Three status tints (`#29394A`, `#2B2947`, `#33433D`) have no confirmed variable names.

## Design gaps that must be resolved before affected milestones

| Gap | Blocks |
|---|---|
| Empty queue state | M6 |
| Engine unavailable / offline / disk-full / duplicate states | M4–M6 |
| Missing-file library state | M7 |
| Light theme variables (or drop the toggle) | M1–M2 |
| Compact (1024) variants for Queue/History/Library | M6–M7 |
| Folder-error and reset-confirm states in Settings | M8 |

## Next task

1. **Sprint 4 — overlays and feedback (M2).** `Dialog` primitive (focus trap, restore, `Esc`, scrim), the 9 dialogs
   with copy read verbatim from Figma, the `Toast` queue (max 3, 4 s, dismiss, `aria-live`), the three menus
   (`FileActionsMenu` 280×234, `DateSortMenu` 280×380, `QueueActionsMenu` 264×268), and `EmptyState`.
2. Sprint 3 evidence is recorded above; commit and push it, then confirm the `ci` workflow stays green.
3. Keep `cargo clean` in the routine loop: `target/` reaches 5–10 GB and the disk has ~20 GiB free.
4. Before Milestone 2 sign-off, do a human/image-capable pixel pass against the Figma frames (see Known limitations).
