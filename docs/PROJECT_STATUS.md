# Project Status

> Update at the end of every milestone. Keep it short and current.

**Last updated:** 2026-12-09
**Phase:** Planning complete · **Sprint 0 complete** (toolchain verified) · Sprint 1 awaiting Milestone 1 approval

## Figma access

| Check | Result |
|---|---|
| MCP server | `figma` → `https://mcp.figma.com/mcp`, configured in project `opencode.json` |
| Auth | `whoami` — `julius legaspi`, Team plan, **Full** seat, `code_layers_enabled: true` |
| File | `B0NxWF7EMbXefskx9MrXlY` (VYDEXIO), read-only session `4b92414c-84c7-46f1-ae1c-256303ae3609` |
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

**Milestone 0 — Sprint 0 complete (2026-12-09).** Toolchain verified; only Milestone 1 approval remains.

**Sprint cadence:** 18 one-week sprints at 25–30 focused hours each. Projected v1.0-rc1 ≈ week of 2027-04-05
(mid-April 2027 with the holiday buffer). Cut lines and the full breakdown are in `roadmap/SPRINT_PLAN.md`.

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

**None for Milestone 1.** Previously listed blockers 1–6 are resolved (see the environment table and ADR-009/011/012).

| # | Remaining gap | Impact | Owner |
|---|---|---|---|
| 1 | No git remote; repo has zero commits | GitHub Actions cannot run until pushed | Sprint 1 |
| 2 | Milestone 1 not yet approved | Sprint 1 cannot start | Product (user) |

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

1. **Approve Milestone 1** (the only gate left).
2. **Sprint 1** — scaffold the shell only, no feature work.
3. During Sprint 1: initial commit → private GitHub repo → CI skeleton (required before the S8 Windows job).
4. Keep `cargo clean` in the routine loop: `target/` reaches 5–10 GB and the disk has 24 GiB free.
