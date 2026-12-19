/** Static presentation data copied verbatim from Figma mirrors 3:7345/3:7549/3:7753/3:7845. */
export type BillingPeriod = "monthly" | "yearly";

export type PricingPlanId = "free" | "pro-monthly" | "pro-yearly" | "lifetime";

export type PricingPlan = {
  readonly id: PricingPlanId;
  readonly name: string;
  readonly priceLabel: string;
  readonly cadence: string;
  readonly summary: string;
  readonly features: readonly string[];
  readonly ctaLabel: string;
  readonly ctaKind: "current" | "purchase";
  readonly footnote: string;
  readonly highlight?: BillingPeriod;
  /** Figma's `BEST VALUE` chip on the annual concept. */
  readonly valueChip?: string;
  /** Docs require the `3:112` treatment on paid concepts. */
  readonly comingSoon?: boolean;
};

export const PURCHASE_UNAVAILABLE = "Purchasing is not available yet";
export const BILLING_UNAVAILABLE = "Billing management will exist with subscriptions.";

export const PRICING_PLANS: readonly PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    priceLabel: "Free",
    cadence: "Free access",
    summary: "The essentials, already yours.",
    features: ["Supported-link downloads", "Standard queue management", "Local download history"],
    ctaLabel: "Current experience",
    ctaKind: "current",
    footnote: "No account needed",
  },
  {
    id: "pro-monthly",
    name: "Pro Monthly",
    priceLabel: "Price TBD",
    cadence: "per month · recurring",
    summary: "Flexible access to future power.",
    features: ["Advanced queue controls", "Future premium features", "Manage or cancel renewal"],
    ctaLabel: "Preview Monthly",
    ctaKind: "purchase",
    footnote: "Planned for a future release",
    highlight: "monthly",
    comingSoon: true,
  },
  {
    id: "pro-yearly",
    name: "Pro Yearly",
    priceLabel: "Price TBD",
    cadence: "per year · one annual payment",
    summary: "The same Pro features, annually.",
    features: ["Everything in Pro Monthly", "One annual payment", "Future premium features"],
    ctaLabel: "Preview Yearly",
    ctaKind: "purchase",
    footnote: "Planned for a future release",
    highlight: "yearly",
    comingSoon: true,
    valueChip: "BEST VALUE",
  },
  {
    id: "lifetime",
    name: "Lifetime",
    priceLabel: "Price TBD",
    cadence: "one-time payment",
    summary: "A license without recurring billing.",
    features: [
      "Permanent license benefits*",
      "Applicable version or benefits",
      "No recurring subscription",
    ],
    ctaLabel: "Preview Lifetime",
    ctaKind: "purchase",
    footnote: "Planned for a future release",
    comingSoon: true,
  },
];

export type ComparisonRow = {
  readonly label: string;
  readonly cells: readonly [string, string, string, string];
};

/** Verbatim comparison copy from `3:7486` / `3:7610`. */
export const COMPARISON_ROWS: readonly ComparisonRow[] = [
  {
    label: "Supported direct-link downloads",
    cells: ["Included", "Included", "Included", "Included"],
  },
  {
    label: "Queue & local history",
    cells: ["Standard", "Advanced*", "Advanced*", "Advanced*"],
  },
  {
    label: "Future premium features",
    cells: ["—", "Planned", "Planned", "Planned"],
  },
  {
    label: "Billing model",
    cells: ["No payment", "Monthly recurring", "Annual recurring", "One-time"],
  },
];

export const COMPARISON_FOOTNOTE =
  "*Concept features and lifetime scope are not final. Pricing, terms and availability will be announced before any purchase.";
