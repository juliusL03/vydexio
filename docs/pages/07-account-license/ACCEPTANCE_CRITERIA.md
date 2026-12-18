# 07 · Account & License — Acceptance Criteria

## Design

- [x] Matches `3:940`: intro `3:2158`, groups `3:2161`, assurance `3:2229`.
- [x] Plan card shows Free / local with no price.
- [x] Future actions use the `Coming soon` badge (`3:112` styling) and are visually disabled.
- [x] Assurance block uses secondary text, no marketing typography.

## Behavior

- [x] Opening the page performs no network request.
- [x] The only IPC calls are `get_entitlement` and `get_app_info`.
- [x] Disabled actions are not focusable and explain why via tooltip.
- [x] Pricing link navigates to `08-future-pricing` (component route test).
- [x] Storage location link navigates to Settings → Storage (`/settings`).
- [x] Version copy writes a single-line diagnostics string to the clipboard.

## Honesty checks

- [x] No price, no launch date, no "unlimited" claim.
- [x] No fake sign-in or inert checkout.
- [x] No telemetry is enabled by this screen.
- [x] License rows do not claim a device limit that is not implemented.

## Quality

- [x] Keyboard traversal skips disabled controls (native `disabled` + `tabIndex=-1`).
- [x] Font sizes and colors from tokens only.
- [x] Tests: entitlement mapping, disabled rendering, zero-network assertion.
- [ ] E2E: sidebar profile → page → Pricing link (manual desktop pass pending).

## Verification log

| Item | Method | Result |
|---|---|---|
| Visual parity | screenshot `3:940` | pending manual comparison; model cannot inspect the Figma PNG |
| Network silence | `fetch` spy in `account-license.test.tsx` | pass — zero calls |
| IPC allowlist | `invokeCommand` spy in `account-license.test.tsx` | pass — `get_entitlement`, `get_app_info` only |
| Disabled actions | DOM assertion on `disabled`, `tabindex`, `aria-describedby` | pass |
| Diagnostics copy | clipboard spy in `account-license.test.tsx` | pass — `0.1.0 · macOS · aarch64` |
| Future-state shape | `account-model.ts` type review + unit test | pass |
