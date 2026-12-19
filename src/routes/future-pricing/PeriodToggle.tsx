import { useRef, type KeyboardEvent } from "react";
import { cx } from "@/components/ui/cx";
import type { BillingPeriod } from "@/routes/future-pricing/pricing-model";

const OPTIONS: ReadonlyArray<{ readonly value: BillingPeriod; readonly label: string }> = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

type PeriodToggleProps = {
  readonly value: BillingPeriod;
  readonly onChange: (period: BillingPeriod) => void;
};

/** Presentation-only segmented control from `3:7402` / `3:7606`; no data is read. */
export function PeriodToggle({ value, onChange }: PeriodToggleProps) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();

    const focused = buttons.current.indexOf(event.target as HTMLButtonElement);
    const current = focused >= 0 ? focused : OPTIONS.findIndex((option) => option.value === value);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (current + step + OPTIONS.length) % OPTIONS.length;
    const nextOption = OPTIONS[next];
    if (!nextOption) return;
    onChange(nextOption.value);
    buttons.current[next]?.focus();
  };

  return (
    <div
      aria-label="Billing period"
      className="flex h-9 w-60 shrink-0 items-start gap-1 rounded-lg bg-surface p-1"
      onKeyDown={handleKeyDown}
      role="group"
    >
      {OPTIONS.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            aria-pressed={selected}
            className={cx(
              "h-7 w-28 shrink-0 rounded-md text-caption font-medium transition-colors duration-[120ms]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              selected ? "bg-primary text-text" : "bg-surface text-text-secondary hover:text-text",
            )}
            key={option.value}
            onClick={() => {
              onChange(option.value);
            }}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
