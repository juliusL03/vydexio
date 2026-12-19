import { useState } from "react";
import { Icon } from "@/components/ui/icon/Icon";
import { AvailabilityNotice } from "@/routes/future-pricing/AvailabilityNotice";
import { BillingManagementRow } from "@/routes/future-pricing/BillingManagementRow";
import { FeatureMatrix } from "@/routes/future-pricing/FeatureMatrix";
import { PeriodToggle } from "@/routes/future-pricing/PeriodToggle";
import { PricingCard } from "@/routes/future-pricing/PricingCard";
import { PRICING_PLANS, type BillingPeriod } from "@/routes/future-pricing/pricing-model";

/** Static, backend-free pricing concept. ADR-010 forbids any purchase path in the MVP. */
export function FuturePricingPage() {
  const [period, setPeriod] = useState<BillingPeriod>("monthly");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-[28px] leading-8 font-semibold text-text">A plan for what’s next.</h2>
        <p className="text-[14px] text-text-secondary">
          Start free today. Explore a possible future for VYDEXIO.
        </p>
      </div>

      <div className="flex min-h-8 items-center gap-2 rounded-lg bg-elevated px-3 text-[11px] leading-[1.45] font-medium text-text-secondary">
        <Icon className="shrink-0" name="shield" size={16} />
        <p>
          Design preview only · Commercial options are planned for a future release. No checkout or
          payment collection.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-semibold tracking-wide text-text-secondary uppercase">
          CHOOSE YOUR FUTURE PLAN
        </p>
        <PeriodToggle onChange={setPeriod} value={period} />
      </div>

      <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {PRICING_PLANS.map((plan) => (
          <PricingCard key={plan.id} period={period} plan={plan} />
        ))}
      </div>

      <FeatureMatrix />
      <AvailabilityNotice />
      <BillingManagementRow />
    </div>
  );
}
