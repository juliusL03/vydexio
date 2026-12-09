# 08 · Future Pricing — Acceptance Criteria

## Design

- [ ] Matches `3:380` (monthly) and `3:472` (yearly); availability block matches `3:656`.
- [ ] Price and plan copy are taken verbatim from the Figma text, not written by the implementer.
- [ ] `Coming soon` badges use the `3:112` treatment.
- [ ] Highlighted plan uses a primary border, not a filled block.
- [ ] No layout shift when toggling period.

## Behavior

- [ ] Every purchase CTA is disabled and explains why (tooltip + accessible name).
- [ ] Toggle changes only presentation; no data is fetched.
- [ ] Page mounts with zero `invoke` and zero `fetch` calls (spy assertion).
- [ ] No external navigation or new-window links.
- [ ] No email capture or waitlist.

## Honesty checks

- [ ] No invented price, currency, discount, or date.
- [ ] "Planned / coming soon" is visible without scrolling.
- [ ] No payment SDK present in the dependency graph for this feature.
- [ ] Billing row does not look actionable.

## Quality

- [ ] Keyboard: toggle reachable, disabled CTAs skipped.
- [ ] Feature matrix collapses to per-plan lists below 1024.
- [ ] Tests: toggle determinism, disabled-CTA semantics, zero-network assertion.
- [ ] E2E: Account & License → Pricing → toggle → back navigation.

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:380` / `3:472` | pending |
| Verbatim pricing copy | compare to Figma text | pending |
| No payment SDK | dependency audit | pending |
