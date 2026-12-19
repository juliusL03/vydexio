# 08 · Future Pricing — Acceptance Criteria

## Design

- [ ] Matches `3:380` (monthly) and `3:472` (yearly); availability block matches `3:656`. _(code follows mirrors `3:7345`/`3:7549`/`3:7753`/`3:7845`; canonical frames returned sparse shell content — human pixel review pending)_
- [x] Price and plan copy are taken verbatim from the Figma text, not written by the implementer. _(verbatim strings extracted from mirrors `3:7345`/`3:7549`/`3:7753`/`3:7845`)_
- [x] `Coming soon` badges use the `3:112` treatment. _(`Badge status="coming-soon"`)_
- [x] Highlighted plan uses a primary border, not a filled block. _(`border-primary` vs `border-border` on card container)_
- [x] No layout shift when toggling period. _(toggle changes selected/highlight state only; no fetch, no card count/layout change)_

## Behavior

- [x] Every purchase CTA is disabled and explains why (tooltip + accessible name).
- [x] Toggle changes only presentation; no data is fetched.
- [x] Page mounts with zero `invoke` and zero `fetch` calls (spy assertion).
- [x] No external navigation or new-window links.
- [x] No email capture or waitlist.

## Honesty checks

- [x] No invented price, currency, discount, or date. _(labels remain `Price TBD` / planned copy; no `$`, no launch date)_
- [x] "Planned / coming soon" is visible without scrolling. _(preview disclosure is directly below the page header)_
- [x] No payment SDK present in the dependency graph for this feature. _(no `package.json`/Cargo dependency added)_
- [x] Billing row does not look actionable. _(disabled button, tooltip reason, no invoice/payment controls)_

## Quality

- [x] Keyboard: toggle reachable, disabled CTAs skipped.
- [x] Feature matrix collapses to per-plan lists below 1024. _(table hidden below `lg`; per-plan cards shown below `lg`)_
- [x] Tests: toggle determinism, disabled-CTA semantics, zero-network assertion.
- [x] E2E: Account & License → Pricing → toggle → back navigation. _(MemoryRouter route test; real desktop E2E still pending)_

## Verification log

| Item                                                           | Method                                                                                | Result                                                                                                                                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visual parity                                                  | screenshot `3:380` / `3:472` / mirrors `3:7345` / `3:7549` / `3:7845`                 | pending — screenshots captured for review, but this model cannot consume images; human/image-capable review required                                                   |
| Verbatim pricing copy                                          | compare to Figma text (`get_design_context` on mirrors)                               | pass (code) — copy strings sourced from `3:7345`/`3:7549`/`3:7753`/`3:7845`; human visual confirmation still pending                                                    |
| No payment SDK / no network surface                            | dependency audit + code inspection + route test                                       | pass — no new deps; no `invoke`/`fetch`/payment SDK imports; `future-pricing.test.tsx` asserts zero invoke/fetch                                                        |
| Toggle / disabled CTA / internal nav                           | `pnpm test src/routes/future-pricing/future-pricing.test.tsx`                         | pass — 6/6                                                                                                                                                              |
| Full gates (2026-12-19)                                        | `pnpm format:check`, `pnpm test`, `pnpm build`, cargo fmt/clippy/test, engine pytest | pass — format clean; 178/178 JS tests; build green; `cargo fmt --check` clean; `cargo clippy --all-targets -- -D warnings` clean; `cargo test` 49/49; pytest 69/69      |
| Account → Pricing navigation (desktop)                         | manual desktop QA                                                                     | pending                                                                                                                                                                 |
