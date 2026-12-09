# 08 · Future Pricing — Interactions

| Element | Trigger | Behavior |
|---|---|---|
| Period toggle | click | Swaps displayed plan labels between monthly and yearly |
| Plan CTA | click | Does nothing — `disabled`; tooltip "Purchasing is not available yet" |
| Plan CTA | keyboard | Not focusable while disabled |
| Billing management row | click | Disabled; explains that billing will exist with subscriptions |
| Availability notice | — | Static text |
| Feature cell | hover | Tooltip with the feature description (text only, no upsell) |

## Keyboard

| Key | Action |
|---|---|
| `←`/`→` | Move between toggle segments |
| `Tab` | Skips disabled CTAs |

## Copy rules

- Show the word "planned" or "coming soon" at least once, visibly, above the fold.
- Never state or imply a release date.
- Never show a struck-through or "limited time" price.
- Never ask for an email address.
- Price strings are copied verbatim from Figma; if a frame lacks a price, the label stays as designed rather than
  being invented.

## Edge cases

| Case | Behavior |
|---|---|
| Yearly toggle in a design that only defines monthly | Hide the toggle; do not fabricate yearly pricing |
| User reaches the route directly | Same static page; no auth, no redirect |
| Offline | Identical rendering (nothing is fetched) |

## Explicitly not implemented (MVP)

- Checkout, Stripe/Paddle/LemonSqueezy, tax calculation, coupons, trials, invoices, license issuance,
  customer portal, analytics on pricing views.
