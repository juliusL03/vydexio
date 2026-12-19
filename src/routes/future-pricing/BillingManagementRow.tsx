import { Badge } from "@/components/ui/badge/Badge";
import { Button } from "@/components/ui/button/Button";
import { Tooltip } from "@/components/ui/tooltip/Tooltip";
import { BILLING_UNAVAILABLE } from "@/routes/future-pricing/pricing-model";

/** Explanatory future row from mirror `3:7753`; never an active invoice link. */
export function BillingManagementRow() {
  return (
    <section
      aria-label="Future billing management"
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Badge label="COMING SOON" status="coming-soon" />
          <h3 className="text-[18px] font-semibold text-text">Your license, clearly managed.</h3>
        </div>
        <Tooltip label={BILLING_UNAVAILABLE}>
          <Button
            aria-label={`Future billing. ${BILLING_UNAVAILABLE}`}
            disabled
            tabIndex={-1}
            variant="secondary"
          >
            Future billing
          </Button>
        </Tooltip>
      </div>
      <p className="text-[12px] leading-[1.45] text-text-secondary">
        Future billing management · Design preview only
      </p>
      <p className="text-[12px] leading-[1.45] text-text-secondary">
        Planned for a future release. No subscription is active and no payment information is
        stored.
      </p>
      <div className="flex items-center justify-between gap-4 border-t border-border pt-3 text-[12px]">
        <span className="text-text-secondary">Renewal date</span>
        <span className="text-text">Not scheduled</span>
      </div>
      <p className="text-[11px] leading-[1.45] text-text-secondary">
        No invoices, payment form or checkout in this preview.
      </p>
    </section>
  );
}
