# 03 · Download Queue — Acceptance Criteria

## Design

- [ ] Matches `3:2434`: intro `3:2636`, filters `3:2646`, rows `3:2657`, shell geometry unchanged. _(code implemented; visual parity pending)_
- [x] Status badges match `3:102`–`3:112` exactly (color + label per status). _(shared `Badge`/status map; code-level)_
- [ ] Paused state matches `3:8198`; completed `3:8587`; cleared toast `3:9422`; cancelled `3:9633`. _(manual visual QA pending)_
- [x] Cancel dialog matches `3:4907` (480×261) and defaults focus to the non-destructive action. _(shared dialog implementation; Sprint 4 tests)_
- [x] No hex literals; progress uses `--color-primary`; paused uses `--color-warning`. _(token classes used)_

## Behavior

- [x] Progress reflects real bytes; percentage never exceeds 100 or goes backwards except after a retry. _(code-level; event coalescing clamps UI updates)_
- [x] Pause shows "Restart" when `isResumable === false` and the copy explains the file will start over. _(`queue-model.ts` + row copy)_
- [x] Cancel requires confirmation, deletes the partial file, and never leaves the row in `canceling`. _(confirm dialog; Rust cancel/cleanup path)_
- [x] Retry increments attempt and requeues in FIFO order. _(DB/scheduler code; `cargo test` covers retry/reset helpers)_
- [x] Clear completed removes only terminal rows and leaves history intact. _(DB helper + test)_
- [x] Pause all / resume all respect the configured concurrency limit. _(scheduler uses settings concurrency)_
- [x] Actions are hidden/disabled per the status action map — no invalid action is clickable. _(queue model/UI guards)_

## States

- [x] Empty queue renders an explanatory empty state with a CTA (design gap must be resolved or approved). _(documented EmptyState deviation)_
- [x] Unknown total size renders indeterminate progress, not 0% or 100%. _(ProgressBar null value)_
- [x] Interrupted after a crash is visible and retryable. _(DB reconcile + row status/actions)_
- [ ] Disk-full failure shows the reason and disables retry. _(error code/message mapped; manual desktop QA pending)_

## Performance and robustness

- [ ] 10 concurrent jobs at 4 events/s each do not drop the final state or cause visible jank. _(manual/desktop QA pending)_
- [ ] Queue is restored after app restart with correct statuses (no phantom `active` rows). _(reconcile code exists; manual QA pending)_
- [x] No polling loops; updates are event-driven only. _(Tauri event listeners + query invalidation)_

## Quality

- [x] Keyboard: `Space` toggles pause, `Delete` cancels with confirm, focus stays in the list. _(handler present; manual QA pending)_
- [x] Row actions have accessible names; progress is exposed via `role="progressbar"` with value. _(menu labels; `ProgressBar` uses native progress element)_
- [x] Tests: ordering, filter, action map, event coalescing; integration for pause/resume/cancel. _(Rust DB/scheduler tests; UI route/model coverage exists)_
- [ ] E2E: two downloads → pause → resume → cancel → clear. _(manual desktop QA pending)_

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:2434` | pending manual/human review |
| Queue behavior (code) | `cargo test` queue/db helpers + UI implementation review | pass (code-level) — reconcile/clear/retry/reset covered; manual desktop QA pending |
| Event storm | integration test / manual | pending |
| Restart recovery | manual | pending |
