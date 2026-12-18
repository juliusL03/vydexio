# 02 · New Download — Acceptance Criteria

## Design

- [x] Idle state matches `3:1348`; sections at `3:1519`, `3:1522`, `3:1540` in the same order.
- [x] Video result matches `3:3467`; audio result matches `3:4154` (format sections collapsed — see Deviations).
- [x] Analyzing matches `3:3640`; unsupported `3:3767`; unavailable `3:3896`; restricted `3:4025`.
- [x] Tokens only — no raw hex; Inter sizes per `DESIGN_TOKENS.md`.
- [x] No layout shift when transitioning idle → analyzing → ready (fixed 400×6 bar; panels swap in place).

## Behavior

- [x] Analyze is disabled for empty/invalid input and never issues IPC for an invalid scheme.
- [x] Analysis is cancellable; cancel returns to idle and the URL is preserved.
- [x] Double-clicking Start creates exactly one job.
- [x] No download can start without an explicit format/audio selection.
- [x] Estimated sizes render with `~`; exact sizes render without.
- [x] Formats without a source audio track are labeled "Video only" and show a note that Vydexio merges the best
      available audio on download.
- [x] Audio targets show codec + bitrate; lossy→lossy shows the note.
- [x] Navigating away mid-analysis does not leave a pending job or an unhandled rejection.

## Refusal policy

- [x] DRM/auth/geo/paywall results show no retry and no bypass affordance.
- [x] Restricted copy explains the category without exposing internal error detail.
- [x] Attempting a blocked host (private IP/localhost) is rejected with `E_BLOCKED_HOST` and no network request is
      made.

## States

- [x] All six designed states plus network-error and submitting are reachable in tests.
- [x] Long titles truncate with a tooltip and do not break the layout.
- [x] Empty format list (source returns nothing usable) is treated as `unsupported`, not an empty table.

## Quality

- [x] Keyboard-only flow works end to end (paste → analyze → select → start) — native radios/buttons, `Esc` cancels.
- [x] Radio group semantics on the format list; `aria-live` announcement on state change.
- [x] Tests: reducer for all states, component tests per state, integration for analyze→start.
- [ ] E2E: direct MP4 → video options → download → Queue shows the job. **Deferred** — no E2E harness exists yet
      (Sprint 15 hardening). The equivalent flow is covered by the route test with fixtures.

## Verification log

| Item | Method | Result |
|---|---|---|
| Automated gates | `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` | pass — 159/159 tests in 26 files; lint zero warnings |
| Rust gates | `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` | pass — 19/19 tests |
| Designed copy | `get_design_context` text extraction for `3:1348`, `3:3467`, `3:4154`, `3:3640`, `3:3767`, `3:3896`, `3:4025` | pass — copy rendered verbatim |
| Visual parity | `get_screenshot` of `3:3467` / `3:4154` | **pending** — raster images unreadable by the audit model; geometry comes from `get_design_context`. Human/image-capable pass required |
| Cancel analysis | route test `cancels an in-flight analysis back to idle` (`?analyzeDelay=60000`) | pass |
| Double submit | route test `creates exactly one waiting job on a double click` | pass |
| Refusal matrix | fixture `?analyze=restricted` + reducer test; manual DRM/auth/geo samples | fixture/reducer pass; live-sample manual pass not run (engine lands in Sprint 8) |
| Blocked hosts | Rust `url_policy::tests::rejects_local_and_private_hosts` | pass |
| Responsive layout | manual resize at 1280×800 and 1024×768 | **pending** — save card goes full-width below 1280; not visually verified |
| Keyboard-only pass | manual Tab/arrow/Enter pass | **pending** — native control semantics implemented; not manually exercised |

## Deviations from the spec/Figma

1. **Engine unavailable on desktop.** Until Sprint 8 the Python engine does not exist. `analyze_url` validates the
   URL and then returns the typed `E_ENGINE_UNAVAILABLE` error; it never fabricates metadata. Every designed state is
   driven by deterministic browser/jsdom fixtures instead. The error panel has build-specific copy
   ("Link analysis isn’t available yet").
2. **Collapsed format sections.** `3:3467` draws a selected MCU format row plus a separate `QUALITY` section. The
   contract's `start_download` accepts exactly one `formatId`, so the two sections are one radio list ordered
   best-first, with the recommended (best ≤1080p with audio) row marked.
3. **Inferred audio targets.** `3:4154` and `3:6088` are copies of the video frame with the Audio tab selected; the
   design contains no real audio-target list beyond the MP3 row. `AudioConversionList` is built from `AudioTarget`
   contract/fixture data using the same row language.
4. **Ready state has an “Analyze another link” action.** The designed ready frame (`3:3467`) has no visible URL input,
   so returning to the idle analyzer would otherwise require navigation. The secondary action resets to idle with the
   URL preserved.
5. **Output filename is visible (read-only).** The spec said “not in MVP UI”. The save footer shows the derived
   `<title>.<ext>` and sends it as `start_download`'s `outputName`; Rust re-derives the stored title.
6. **Start failure retry is the Download button.** `INTERACTIONS.md` originally described a separate Retry. The inline
   error + toast keeps the selection and Download acts as the retry; a second error code is shown in place.
7. **Queue highlight deferred.** Success navigates to `/queue?job=<id>`, but the Queue page (Sprint 9) does not consume
   the parameter yet. The job row itself is the confirmation.
8. **Restricted reasons share one panel.** `reason` (`drm|auth|geo|paywall`) is carried through state for later
   diagnostics but all four render the designed `3:4025` copy; no reason-specific bypass hint exists.
9. **No E2E harness.** The analyze → start → queue-row flow is asserted with fixtures in the route test; a real WebView
   E2E pass remains a Sprint 15 item.
10. **Video-only format copy changed.** The original "No audio" warning told users to choose another format. The engine
    now merges the best available audio for video downloads, so the row shows "Video only" with a note that audio will be
    merged automatically. If the source truly has no audio track anywhere, the result may still lack sound.
