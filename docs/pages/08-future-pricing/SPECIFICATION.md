# 08 · Future Pricing — Specification

## A. Purpose

Communicate the intended commercial model **without selling anything**. It exists so the product has a coherent
plan story and the design work is captured, while the MVP ships free and local.

Users: people curious about Pro. In the MVP this is an informational page reached from Account & License.

Problem solved: pricing concepts are usually scattered across docs; here they are one page that is explicitly marked
as planned — and it is impossible to accidentally buy something.

## B. Figma reference

- Page: `PAGE 06 — Future Pricing`
- Frames: `Pricing concept — Monthly` `3:380`, `Pricing concept — Yearly` `3:472`,
  `Future billing management` `3:564`, `Planned availability` `3:656` (all 1440×960)
- Prototype mirrors: `3:7345`, `3:7549`, `3:7753`, `3:7845`
- Board: `16:1673`

## C. Layout

| Region | Content |
|---|---|
| Header | Standard shell |
| Intro | Title + "planned" notice |
| Period toggle | Monthly ⇄ Yearly (presentation only) |
| Plan cards | Free, Pro (monthly/yearly), Lifetime — card count is a design question, see §E |
| Feature matrix | Capability rows per plan |
| Availability notice | "Not available yet" statement, no dates |

**Note:** exact prices, currency, and the precise number of plan cards were **not extracted** in this audit
(no copy/image review). The implementation must read the real text from the Figma frames rather than inventing numbers.

## D. Components

`PricingCard`, `PeriodToggle`, `FeatureMatrix`, `AvailabilityNotice`, plus shared `Badge` (`Coming soon`),
`Button` (disabled). See `COMPONENTS.md`.

## E. Data

```ts
type BillingPeriod = "monthly" | "yearly" | "lifetime";
interface PricingPlan {
  id: "free" | "pro" | "lifetime";
  name: string;
  period?: "month" | "year";
  priceLabel: string;        // verbatim from Figma — never computed in MVP
  features: { label: string; included: boolean }[];
  badge?: "Coming soon";
  ctaDisabled: true;
}
```
In the MVP this is **static presentation data** with no purchase path. No price calculation, no currency conversion,
no tax logic.

## F. Interactions

Toggle period (switches the displayed plan copy), and nothing else. Every CTA is disabled with an explanation.
No external links, no checkout, no "notify me" email capture (that would be a network + privacy surface).

## G. States

| State | Design |
|---|---|
| Monthly view | `3:380` |
| Yearly view | `3:472` |
| Billing management | `3:564` — future, visible only as an explanatory row |
| Planned availability | `3:656` |
| Purchase | **does not exist** |
| Error/loading | N/A — no data fetched |

## H. Integration

None. No Tauri commands, no network, no DB. This page must be importable into a build with zero backend.

## I. Testing

- Unit: period toggle swaps copy deterministically; no plan is ever `ctaEnabled`.
- Component: cards render verbatim labels; badge present; disabled CTA has accessible reason.
- Integration: mounting the page performs zero `invoke` and zero `fetch` (assert with spies).
- E2E: reachable from Account & License; toggle works; no navigation off-app.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: no purchasable action, no network, no invented prices, and a clear "planned"
statement on screen.
