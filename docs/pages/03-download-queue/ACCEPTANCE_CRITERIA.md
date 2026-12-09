# 03 · Download Queue — Acceptance Criteria

## Design

- [ ] Matches `3:2434`: intro `3:2636`, filters `3:2646`, rows `3:2657`, shell geometry unchanged.
- [ ] Status badges match `3:102`–`3:112` exactly (color + label per status).
- [ ] Paused state matches `3:8198`; completed `3:8587`; cleared toast `3:9422`; cancelled `3:9633`.
- [ ] Cancel dialog matches `3:4907` (480×261) and defaults focus to the non-destructive action.
- [ ] No hex literals; progress uses `--color-primary`; paused uses `--color-warning`.

## Behavior

- [ ] Progress reflects real bytes; percentage never exceeds 100 or goes backwards except after a retry.
- [ ] Pause shows "Restart" when `isResumable === false` and the copy explains the file will start over.
- [ ] Cancel requires confirmation, deletes the partial file, and never leaves the row in `canceling`.
- [ ] Retry increments attempt and requeues in FIFO order.
- [ ] Clear completed removes only terminal rows and leaves history intact.
- [ ] Pause all / resume all respect the configured concurrency limit.
- [ ] Actions are hidden/disabled per the status action map — no invalid action is clickable.

## States

- [ ] Empty queue renders an explanatory empty state with a CTA (design gap must be resolved or approved).
- [ ] Unknown total size renders indeterminate progress, not 0% or 100%.
- [ ] Interrupted after a crash is visible and retryable.
- [ ] Disk-full failure shows the reason and disables retry.

## Performance and robustness

- [ ] 10 concurrent jobs at 4 events/s each do not drop the final state or cause visible jank.
- [ ] Queue is restored after app restart with correct statuses (no phantom `active` rows).
- [ ] No polling loops; updates are event-driven only.

## Quality

- [ ] Keyboard: `Space` toggles pause, `Delete` cancels with confirm, focus stays in the list.
- [ ] Row actions have accessible names; progress is exposed via `role="progressbar"` with value.
- [ ] Tests: ordering, filter, action map, event coalescing; integration for pause/resume/cancel.
- [ ] E2E: two downloads → pause → resume → cancel → clear.

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:2434` | pending |
| Event storm | integration test | pending |
| Restart recovery | manual | pending |
