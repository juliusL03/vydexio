import { Badge } from "@/components/ui/badge/Badge";
import { Icon } from "@/components/ui/icon/Icon";

/** Static availability copy from mirror `3:7845`. No dates, waitlist, or checkout. */
export function AvailabilityNotice() {
  return (
    <section
      aria-label="Planned availability"
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
    >
      <div className="flex items-center gap-3">
        <Badge label="PLANNED FOR A FUTURE RELEASE" status="coming-soon" />
        <span className="flex size-12 items-center justify-center rounded-xl bg-elevated text-text-secondary">
          <Icon name="shield" size={24} />
        </span>
      </div>
      <h3 className="text-[25px] leading-[1.45] font-semibold text-text">
        Not available to purchase yet.
      </h3>
      <p className="text-[14px] leading-[1.45] text-text-secondary">
        You’re viewing a future licensing concept for VYDEXIO. Monthly, yearly and lifetime options
        are not part of the first release.
      </p>
      <div className="flex flex-col gap-2 rounded-lg bg-background p-4 text-[12px] leading-[1.45]">
        <p className="font-medium text-text">Price TBD · Terms and feature scope to be announced</p>
        <p className="text-text-secondary">
          No charge. No checkout. No subscription has been created.
        </p>
        <p className="text-text-secondary">
          Basic direct-link downloads remain free and need no account.
        </p>
      </div>
    </section>
  );
}
