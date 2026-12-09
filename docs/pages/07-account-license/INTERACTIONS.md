# 07 · Account & License — Interactions

| Element | Trigger | Behavior |
|---|---|---|
| Plan card | — | Static; no click target in MVP |
| Upgrade / View plans | click | Navigates to `/pricing` (informational) |
| Sign in | click | Disabled; tooltip "Accounts are not available yet" |
| Activate license | click | Disabled; tooltip explains licensing is planned |
| Manage subscription | — | Not rendered in MVP (no subscription exists) |
| Storage location | click | Navigates to Settings → Storage |
| Legal information | click | Opens bundled legal notices |
| Version | click | Copies diagnostics (`version · os · arch`) to clipboard + toast |

## Keyboard

| Key | Action |
|---|---|
| `Tab` | Skips disabled actions (they are not focusable) |
| `Enter` | Activates the focused link (Pricing, Settings) |

## Copy rules

- Never say "Free forever" or imply a date.
- Never show a price on this screen (prices live on Pricing, which is itself marked as a concept).
- State facts only: "Vydexio works locally. Your files stay on this device."
- The assurance block must not claim encryption or backup.

## Edge cases

| Case | Behavior |
|---|---|
| Future Pro build | `PlanCard` renders `pro`, status `active`; all other rows unchanged |
| Expired license (future) | Status badge + explanation; downloads remain local and unrestricted unless product decides otherwise |
| Offline | No effect — nothing is fetched |

## Explicitly not implemented (MVP)

- Sign-in, OAuth, device limits, license keys, restore purchase, invoices, tax handling, telemetry opt-in flow.
- Any write to the keychain.
