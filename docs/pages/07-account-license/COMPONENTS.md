# 07 · Account & License — Components

## Page-specific

### `PlanCard`
- **Figma:** inside `3:2161`
- **Props:** `{ plan: "free" | "pro"; status: "local" | "active" | "expired"; onUpgrade?: () => void }`
- **Rules:** Free shows "Local workspace · no account required". Pro states are not rendered in MVP.
  `onUpgrade` navigates to Pricing, never opens a checkout.

### `LicenseRow`
- **Props:** `{ label: string; value?: string; action?: { label: string; disabled?: boolean; reason?: string } }`
- **Rules:** disabled actions must carry a reason in `title`/tooltip; never a dead button with no explanation.

### `AssuranceBlock`
- **Figma:** `3:2229`
- **Props:** `{ points: string[] }`
- **Rules:** plain statements of fact (local storage, no telemetry by default, files stay on disk). No marketing claims.

### `ComingSoonBadge`
- Thin wrapper over shared `Badge` with `status="Coming soon"`; used for Sign in, Activate, Manage subscription.

## Shared components used

`Badge`, `Button` (disabled state), `SettingsGroup`, `Icon`, `Tooltip`.

## Composition

```
AccountLicensePage
├── PlanCard (Free / local)
├── SettingsGroup "License"
│   ├── LicenseRow (Plan) 
│   ├── LicenseRow (Sign in) — disabled + Coming soon
│   └── LicenseRow (Activate license) — disabled + Coming soon
├── SettingsGroup "Data & privacy"
│   ├── LicenseRow (Storage location) → link to Settings
│   └── LicenseRow (Telemetry: off)
└── AssuranceBlock
```

## Constraints

- No form inputs on this page in MVP.
- No hidden network path: importing a billing SDK here is a scope violation.
- No copy that promises a launch date or a price.
