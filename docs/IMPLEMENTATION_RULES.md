# Implementation Rules

Binding for every agent and developer. These override convenience.

## Scope discipline

1. **Never implement multiple unrelated pages in one task.** One screen per change set.
2. **Read the relevant page specification before writing code.** If it is missing or contradicts Figma, stop and fix the doc first.
3. **Follow the Figma design.** File key `B0NxWF7EMbXefskx9MrXlY`. Use the frame IDs in `SCREEN_INVENTORY.md`.
   Deviations must be recorded in `DECISIONS.md` with a reason.
4. **Reuse shared components.** Before creating a component, check `COMPONENT_CATALOG.md`. Duplicated UI is a defect.
5. **Avoid unnecessary dependencies.** Every new package needs a one-line justification in the PR/commit and, if architectural, in `DECISIONS.md`.

## Code quality

6. **TypeScript everywhere in the UI.** No `any` in public surfaces; expand `unknown` at the boundary. Types shared across the IPC boundary live in one module and mirror `INTEGRATION_CONTRACTS.md`.
7. **Python services stay independent and testable.** No Tauri imports, no UI knowledge, no direct SQLite access. Pure functions plus a thin protocol loop.
8. **Keep UI and background processing separate.** No download, FFmpeg, or blocking filesystem work on the renderer or the Tauri main thread.
9. **Add appropriate error handling.** Every Tauri command returns a typed `Result`; every background failure maps to a user-visible state, never a silent failure. No `unwrap()` in Rust command paths that can be reached by input.

## Verification

10. **Test before marking tasks complete.** Unit tests for logic, component tests for UI states, integration tests for commands, E2E for the golden path. A screen is not done because it renders.
11. **Update documentation after implementation.** `PROJECT_STATUS.md`, `CHANGELOG.md`, and the page spec's acceptance checklist.
12. **Never claim a feature is complete without verifying it.** "Should work" is not evidence. State exactly what you ran.

## Safety and legality

13. No DRM/authentication/geo-restriction bypass. Reject at input, do not attempt and fail.
14. No arbitrary shell execution from the frontend. No string-built commands. No `shell:allow-execute` in capabilities.
15. Never log full URLs with query tokens, cookies, or user paths at info level.
16. Never write outside user-approved directories; validate and canonicalize every path.

## Process

17. Update `PROJECT_STATUS.md` at the end of every milestone.
18. If context grows too large, finish the current unit, then write a handoff note into `PROJECT_STATUS.md`.
19. Do not silently widen scope because a dependency was convenient. Ask, or log the decision.
