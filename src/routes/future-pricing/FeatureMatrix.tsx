import { Tooltip } from "@/components/ui/tooltip/Tooltip";
import {
  COMPARISON_FOOTNOTE,
  COMPARISON_ROWS,
  PRICING_PLANS,
} from "@/routes/future-pricing/pricing-model";

/**
 * Comparison from `3:7486`. Below 1024px it becomes per-plan lists instead of a
 * horizontally scrolling table, as required by the page spec.
 */
export function FeatureMatrix() {
  return (
    <section aria-label="Compare the essentials" className="flex flex-col gap-3">
      <div className="hidden rounded-xl border border-border bg-surface px-4 py-3 lg:block">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">Compare the essentials</caption>
          <thead>
            <tr>
              <th className="w-[35%] pb-2 text-[11px] font-semibold text-text" scope="col">
                Compare the essentials
              </th>
              {PRICING_PLANS.map((plan) => (
                <th
                  className="pb-2 text-[11px] font-semibold text-text-secondary"
                  key={plan.id}
                  scope="col"
                >
                  {plan.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map((row) => (
              <tr className="border-t border-border" key={row.label}>
                <th className="py-2 text-[10px] font-normal text-text" scope="row">
                  <Tooltip label={COMPARISON_FOOTNOTE}>
                    <span tabIndex={0}>{row.label}</span>
                  </Tooltip>
                </th>
                {PRICING_PLANS.map((plan, index) => {
                  const cell = row.cells[index];
                  return (
                    <td className="py-2 text-[10px] text-text-secondary" key={plan.id}>
                      {cell === "—" ? <span aria-label="not included">{cell}</span> : cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:hidden">
        {PRICING_PLANS.map((plan) => (
          <section
            aria-label={`${plan.name} comparison`}
            className="rounded-xl border border-border bg-surface p-4"
            key={plan.id}
          >
            <h3 className="text-[13px] font-semibold text-text">{plan.name}</h3>
            <dl className="mt-3 flex flex-col gap-2">
              {COMPARISON_ROWS.map((row, index) => {
                const cell = row.cells[index];
                return (
                  <div className="flex items-start justify-between gap-3" key={row.label}>
                    <dt className="text-[11px] text-text-secondary">{row.label}</dt>
                    <dd className="shrink-0 text-[11px] text-text">
                      {cell === "—" ? <span aria-label="not included">{cell}</span> : cell}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
      </div>

      <p className="text-[10px] leading-[1.45] text-text-secondary">{COMPARISON_FOOTNOTE}</p>
    </section>
  );
}
