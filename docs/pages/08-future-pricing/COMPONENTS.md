# 08 · Future Pricing — Components

## Page-specific

### `PricingCard`
- **Figma:** inside `3:380` / `3:472`
- **Props:** `{ plan: PricingPlan; highlighted?: boolean }`
- **Rules:** price label is rendered verbatim; `Coming soon` badge on paid plans; CTA is `Button` with
  `disabled` and an accessible explanation ("Purchasing is not available yet"). Highlighted card uses a primary
  border, not a filled primary background (matches the design's restraint).

### `PeriodToggle`
- **Props:** `{ value: BillingPeriod; onChange }`
- **Rules:** segmented control, two or three segments per the real design; selection is a UI pref only; no refetch.

### `FeatureMatrix`
- **Props:** `{ plans: PricingPlan[]; rows: string[] }`
- **Rules:** check/dash per cell; dash must be a real dash glyph with an accessible "not included" label; on narrow
  widths the matrix collapses to per-plan lists rather than horizontal scrolling.

### `AvailabilityNotice`
- **Figma:** `3:656`
- **Rules:** states that plans are planned and not sold; no dates, no countdown, no "join the waitlist".

### `BillingManagementRow` (future)
- **Figma:** `3:564`
- **Rules:** rendered disabled with an explanation; must not resemble an active invoice link.

## Shared components used

`Badge`, `Button` (disabled), `Icon`, `Tooltip`, `SettingsGroup` (for the availability block).

## Composition

```
FuturePricingPage
├── AvailabilityNotice
├── PeriodToggle
├── PricingCard × n
├── FeatureMatrix
└── BillingManagementRow (disabled, future)
```

## Hard constraints

- No payment SDK import anywhere in this route.
- No plan data fetched from a server in MVP.
- No currency formatting logic; the label is a string from the design.
- No external navigation (`target="_blank"` to a checkout) — forbidden in the MVP.
