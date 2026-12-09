# 02 · New Download — Acceptance Criteria

## Design

- [ ] Idle state matches `3:1348`; sections at `3:1519`, `3:1522`, `3:1540` in the same order.
- [ ] Video result matches `3:3467`; audio result matches `3:4154`.
- [ ] Analyzing matches `3:3640`; unsupported `3:3767`; unavailable `3:3896`; restricted `3:4025`.
- [ ] Tokens only — no raw hex; Inter sizes per `DESIGN_TOKENS.md`.
- [ ] No layout shift when transitioning idle → analyzing → ready.

## Behavior

- [ ] Analyze is disabled for empty/invalid input and never issues IPC for an invalid scheme.
- [ ] Analysis is cancellable; cancel returns to idle and the URL is preserved.
- [ ] Double-clicking Start creates exactly one job.
- [ ] No download can start without an explicit format/audio selection.
- [ ] Estimated sizes render with `~`; exact sizes render without.
- [ ] Formats without audio display a warning before download.
- [ ] Audio targets show codec + bitrate; lossy→lossy shows the note.
- [ ] Navigating away mid-analysis does not leave a pending job or an unhandled rejection.

## Refusal policy

- [ ] DRM/auth/geo/paywall results show no retry and no bypass affordance.
- [ ] Restricted copy explains the category without exposing internal error detail.
- [ ] Attempting a blocked host (private IP/localhost) is rejected with `E_BLOCKED_HOST` and no network request is made.

## States

- [ ] All six designed states plus network-error and submitting are reachable in tests.
- [ ] Long titles truncate with a tooltip and do not break the layout.
- [ ] Empty format list (source returns nothing usable) is treated as `unsupported`, not an empty table.

## Quality

- [ ] Keyboard-only flow works end to end (paste → analyze → select → start).
- [ ] Radio group semantics on the format list; `aria-live` announcement on state change.
- [ ] Tests: reducer for all states, component tests per state, integration for analyze→start.
- [ ] E2E: direct MP4 → video options → download → Queue shows the job.

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | `get_screenshot` of `3:3467` / `3:4154` | pending |
| Cancel analysis | manual | pending |
| Refusal matrix | manual against DRM/auth/geo samples | pending |
