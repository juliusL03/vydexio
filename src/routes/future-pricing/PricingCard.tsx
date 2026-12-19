import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge/Badge";
import { Button } from "@/components/ui/button/Button";
import { buttonClasses } from "@/components/ui/button/button.variants";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/icon/Icon";
import { Tooltip } from "@/components/ui/tooltip/Tooltip";
import {
  PURCHASE_UNAVAILABLE,
  type BillingPeriod,
  type PricingPlan,
} from "@/routes/future-pricing/pricing-model";

type PricingCardProps = {
  readonly plan: PricingPlan;
  readonly period: BillingPeriod;
};

/** Card structure from `3:7408`, `3:7427`, `3:7446` and `3:7467`. */
export function PricingCard({ plan, period }: PricingCardProps) {
  const highlighted = plan.highlight === period;

  return (
    <section
      aria-label={`${plan.name} plan`}
      className={cx(
        "flex h-72 min-w-0 flex-col gap-2 overflow-hidden rounded-xl border bg-surface p-4",
        highlighted ? "border-primary" : "border-border",
      )}
    >
      <div className="flex shrink-0 items-center gap-2">
        <h3 className="min-w-0 flex-1 text-[17px] leading-[1.45] font-semibold text-text">
          {plan.name}
        </h3>
        {plan.valueChip ? (
          <span className="flex h-6 shrink-0 items-center rounded-md bg-elevated px-2 text-[10px] font-semibold whitespace-nowrap text-primary-hover">
            {plan.valueChip}
          </span>
        ) : null}
        {plan.comingSoon ? <Badge status="coming-soon" /> : null}
      </div>

      <p className="shrink-0 text-[27px] leading-[1.45] font-bold text-text">{plan.priceLabel}</p>
      <p className="shrink-0 text-[10px] leading-[1.45] text-text-secondary">{plan.cadence}</p>
      <p className="shrink-0 text-[11px] leading-[1.45] text-text-secondary">{plan.summary}</p>

      <ul className="flex shrink-0 flex-col gap-[5px]">
        {plan.features.map((feature) => (
          <li
            className="flex items-start gap-[6px] text-[11px] leading-[1.45] text-text-secondary"
            key={feature}
          >
            <Icon className="mt-px text-success" name="check" size={16} />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-auto flex shrink-0 flex-col gap-2">
        {plan.ctaKind === "current" ? (
          <Link className={buttonClasses("secondary", true)} to="/account">
            {plan.ctaLabel}
          </Link>
        ) : (
          <Tooltip className="w-full" label={PURCHASE_UNAVAILABLE}>
            <Button
              aria-label={`${plan.ctaLabel}. ${PURCHASE_UNAVAILABLE}`}
              disabled
              fullWidth
              tabIndex={-1}
              variant="secondary"
            >
              {plan.ctaLabel}
            </Button>
          </Tooltip>
        )}
        <p className="text-[9px] leading-[1.45] text-primary-hover">{plan.footnote}</p>
      </div>
    </section>
  );
}
