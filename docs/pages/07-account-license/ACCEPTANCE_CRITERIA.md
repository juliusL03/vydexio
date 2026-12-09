# 07 · Account & License — Acceptance Criteria

## Design

- [ ] Matches `3:940`: intro `3:2158`, groups `3:2161`, assurance `3:2229`.
- [ ] Plan card shows Free / local with no price.
- [ ] Future actions use the `Coming soon` badge (`3:112` styling) and are visually disabled.
- [ ] Assurance block uses secondary text, no marketing typography.

## Behavior

- [ ] Opening the page performs no network request.
- [ ] The only IPC calls are `get_entitlement` and `get_app_info`.
- [ ] Disabled actions are not focusable and explain why via tooltip.
- [ ] Pricing link navigates to `08-future-pricing`.
- [ ] Storage location link navigates to Settings → Storage.
- [ ] Version copy writes a single-line diagnostics string to the clipboard.

## Honesty checks

- [ ] No price, no launch date, no "unlimited" claim.
- [ ] No fake sign-in or inert checkout.
- [ ] No telemetry is enabled by this screen.
- [ ] License rows do not claim a device limit that is not implemented.

## Quality

- [ ] Keyboard traversal skips disabled controls.
- [ ] Font sizes and colors from tokens only.
- [ ] Tests: entitlement mapping, disabled rendering, zero-network assertion.
- [ ] E2E: sidebar profile → page → Pricing link.

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:940` | pending |
| Network silence | request spy test | pending |
| Future-state shape | type review | pending |
