# Changelog

All notable documentation and code changes. Format based on Keep a Changelog.
No release has shipped yet.

## [Unreleased] — planning and documentation phase

### Added
- `AGENTS.md` and `docs/README.md` as the entry points.
- Product definition: vision, users, MVP scope, non-goals, limitations, platform requirements.
- 10 architecture decision records (ADR-001 … ADR-010); ADR-009 left `Proposed`.
- Implementation rules and a reusable single-page implementation prompt template.
- Figma MCP connection in project `opencode.json`, verified with `whoami` (Team plan, Full seat).
- Full read-only audit of file `B0NxWF7EMbXefskx9MrXlY`: 8 pages, 108 top-level frames, 8 real screens, 9 dialogs,
  6 toast variants.
- Extracted 13 semantic color tokens, the Inter type scale (10–40px), radii (8/12), and the 4/8/12/16/24 spacing scale.
- Measured shell geometry: 1440×960 frame, 224px sidebar, 72px header, 1216×888 content, 32px inset.
- Architecture: tech stack evaluation, process model, repository layout, data flows, threat model, SQLite schema,
  and the full IPC/JSON-RPC contract.
- Design: system rules, tokens, component catalog (Button/Input/Badge/20 icons + shell + data + overlay tiers).
- Page specifications for all 8 real screens (specification, components, interactions, acceptance criteria).
- Implementation roadmap with Milestones 0–11 and per-milestone definition of done.
- `roadmap/SPRINT_PLAN.md`: 18 one-week sprints at 25–30 h/week, with calendar projection, cut lines,
  critical path, and a per-sprint risk register. Wired into `AGENTS.md` reading order and `PROJECT_STATUS.md`.

### Notes
- No application code, dependencies, or build output were created.
- The Figma file was not modified.
- Screenshots could not be reviewed (model without image input); pixel verification is outstanding and recorded.

## [Unreleased] — Sprint 0 closed (2026-12-09)

### Added
- `.node-version` pinning Node `24.23.0` (LTS) per project, so CI and non-interactive shells resolve the
  same Node the interactive shell gets from `fnm`.
- `scripts/setup-dev.sh` — check-only environment verifier with a human-readable table and a `--json` mode;
  exits `1` on any FAIL. It never installs anything.
- ADR-011 (unsigned builds, distribution limited to the author) and ADR-012 (Windows installers built in
  GitHub Actions, never locally).
- `Distribution targets` table and the unsigned/CI hard constraints in `AGENTS.md`.

### Changed
- ADR-009 moved from `Proposed` to **Approved**: the Homebrew FFmpeg build (`9.1`, `GPL-3.0-or-later`) is
  acceptable for private, non-distributed builds; it must be superseded by an LGPL build before any public
  distribution.
- `SPRINT_PLAN.md`: Sprint 0 marked **closed** with verified versions; full Xcode removed (Command Line Tools
  provide the SDK, `codesign`, `notarytool`, `stapler`, `hdiutil`); Sprint 1 gains the initial commit, private
  GitHub remote, and CI skeleton; Sprint 8 gains the Windows CI job; Sprints 16/17 rewritten for unsigned,
  CLT-only macOS packaging and a CI-built Windows `.exe`.
- `PROJECT_STATUS.md`: verified environment table added; blockers 1–6 resolved; remaining gaps are the missing
  git remote and Milestone 1 approval.
- `.gitignore`: `docs/` removed from the ignore list — documentation is a tracked deliverable, matching the
  file header and `AGENTS.md`.

### Notes
- Verified toolchain: Rust `1.100.1`, cargo `1.100.1`, rustup `1.29.3`, Node `24.23.0`, pnpm `10.30.3`,
  Python `3.12.16`, FFmpeg/ffprobe `9.1`, macOS SDK `26.2`.
- Full Xcode is **not installed and not required**; installing it would have cost 15–40 GB against 24 GiB free.
- No application code was created; stack startup is gated on Milestone 1 approval.
