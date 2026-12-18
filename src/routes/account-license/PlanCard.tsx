import { Badge } from "@/components/ui/badge/Badge";
import { Icon } from "@/components/ui/icon/Icon";
import { displayedFeatureLabels, planPresentation } from "@/routes/account-license/account-model";
import { CheckRow } from "@/routes/account-license/LicenseRow";
import type { Entitlement } from "@/types/ipc";

/** `Your current license` on `3:940`: no price, no checkout, no upgrade action. */
export function PlanCard({ entitlement }: { readonly entitlement: Entitlement }) {
  const plan = planPresentation(entitlement);
  const features = displayedFeatureLabels(entitlement);

  return (
    <section
      aria-labelledby="account-plan-heading"
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6"
    >
      <h3 className="text-[16px] font-semibold text-text" id="account-plan-heading">
        Your current license
      </h3>

      <div className="flex items-center justify-between gap-4">
        <p className="text-[13px] text-text">{plan.title}</p>
        <Badge label={plan.badgeLabel} status="completed" />
      </div>

      <p className="text-[22px] font-semibold text-text">{plan.headline}</p>

      <ul className="flex flex-col gap-2">
        {features.map((feature) => (
          <CheckRow key={feature} label={feature} />
        ))}
      </ul>

      {!entitlement.features.audioConversion ? (
        <p className="flex items-start gap-[10px] text-[13px] text-text-secondary">
          <Icon className="mt-0.5" name="warning" size={16} />
          <span>Audio conversion is not available in this entitlement.</span>
        </p>
      ) : null}
    </section>
  );
}
