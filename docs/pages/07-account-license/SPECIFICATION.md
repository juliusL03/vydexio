# 07 · Account & License — Specification

## A. Purpose

Show the user what they have today (a local, free workspace with no account) and prepare the surface for future
licensing without shipping any of it. The screen must be honest: no fake sign-in, no inert "upgrade" that implies a
working checkout.

Users: everyone who clicks the guest profile or wants reassurance about data locality.

Problem solved: commercial desktop tools either hide their plan state or force an account for local features. Vydexio
needs neither in the MVP.

## B. Figma reference

- Page: `PAGE 05 — Settings & Account`
- Frame: `Account & License` — node `3:940` (1440×960)
- Sections: `Page introduction` `3:2158`, `Settings groups` `3:2161`, `Account assurance` `3:2229`
- Prototype mirror: `3:6966`

## C. Layout

| Region | Content |
|---|---|
| Header | Standard shell |
| Intro | Title + one-line explanation of local-first usage |
| Plan card | Current plan (Free), status badge, short feature list |
| Groups | License/device rows (disabled), data & privacy rows, support row |
| Assurance | Statement about local storage and no telemetry by default |

Single column of grouped panels; no tabs, no forms.

## D. Components

`PlanCard`, `LicenseRow`, `AssuranceBlock`, plus shared `Badge` (`Coming soon`), `Button` (disabled where future),
`SettingsGroup`. See `COMPONENTS.md`.

## E. Data

```ts
interface Entitlement {
  plan: "free" | "pro";
  status: "local" | "active" | "expired";
  features: { maxConcurrent: number; audioConversion: boolean; bulkActions: boolean };
}
```
MVP: `{ plan: "free", status: "local", features: { maxConcurrent: 4, audioConversion: true, bulkActions: false } }`.
No network call, no token, no PII. Stored nowhere (derived) until licensing exists.

## F. Interactions

Navigate to Pricing (informational), open legal information, copy version/diagnostics. Any future action
(Sign in, Activate, Manage subscription) is rendered **disabled** with a "Coming soon" badge and a tooltip.

## G. States

| State | Design |
|---|---|
| Local/free (MVP) | `3:940` |
| Pro active | **not designed** — future |
| Expired | **not designed** — future |
| Offline check failure | N/A in MVP (no network) |
| Loading | N/A (synchronous local value) |

## H. Integration

| Call | Use |
|---|---|
| `get_entitlement` | Reads the local entitlement |
| `get_app_info` | Version, arch, OS for the diagnostics row |

The bundled `licenses/THIRD_PARTY_NOTICES.md` is imported into the renderer at build time and shown in a local
dialog. It does not add a third runtime IPC call, and `open_file` remains restricted to approved media paths.

No events. No billing SDK. No keychain access in MVP.

## I. Testing

- Unit: entitlement mapping, disabled-action rendering, feature row truthfulness.
- Component: plan card (free), coming-soon badges, disabled buttons with reasons.
- Integration: no network calls occur when opening the page (assert zero fetch/invoke beyond `get_entitlement`/`get_app_info`).
- E2E: navigate from sidebar profile → page renders → Pricing link works.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: zero payment surface, zero network, zero false promises; the future shape is
defined in types so later work does not rewrite the page.
