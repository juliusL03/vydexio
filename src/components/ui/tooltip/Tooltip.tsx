import { cloneElement, useId, type ReactElement } from "react";
import { cx } from "@/components/ui/cx";

type TooltipProps = {
  readonly label: string;
  /** A single focusable element; it receives `aria-describedby`. */
  readonly children: ReactElement<{ "aria-describedby"?: string }>;
  readonly side?: "top" | "bottom";
  readonly className?: string;
};

/**
 * **Inferred** — no tooltip node exists in `PAGE 02`. Pages 07/08 require one to
 * explain disabled actions, so this is a minimal accessible tooltip: shown on
 * hover and keyboard focus, linked with `aria-describedby`, never the only
 * carrier of meaning (the trigger keeps its own accessible name).
 */
export function Tooltip({ label, children, side = "top", className }: TooltipProps) {
  const id = useId();

  return (
    <span className={cx("group/tooltip relative inline-flex", className)}>
      {cloneElement(children, { "aria-describedby": id })}
      <span
        className={cx(
          "pointer-events-none absolute left-1/2 z-10 w-max max-w-64 -translate-x-1/2 rounded-md bg-elevated px-2 py-1 text-caption text-text opacity-0 shadow-md transition-opacity duration-[120ms] group-hover/tooltip:opacity-100 group-focus-within/tooltip:opacity-100",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2",
        )}
        id={id}
        role="tooltip"
      >
        {label}
      </span>
    </span>
  );
}
