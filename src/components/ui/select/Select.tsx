import type { ComponentPropsWithRef } from "react";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/icon/Icon";

export type SelectOption = {
  readonly value: string;
  readonly label: string;
};

type SelectProps = {
  readonly options: readonly SelectOption[];
  readonly className?: string;
} & Omit<ComponentPropsWithRef<"select">, "children" | "size">;

/**
 * 240×40 in Figma (`3:221`): `Elevated` fill, 8px radius, 12px inset, 13px text
 * and a 24px chevron. The designed chevron points right; a dropdown needs it to
 * point down, so it is rotated 90° here (recorded in the sprint notes).
 */
export function Select({ options, className, ...rest }: SelectProps) {
  return (
    <div className={cx("relative w-full", className)}>
      <select
        className="h-10 w-full appearance-none rounded-md border border-transparent bg-elevated pr-9 pl-3 text-label text-text transition-colors duration-[120ms] hover:bg-border focus-visible:border-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        {...rest}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rotate-90 text-text-secondary"
        name="chevron"
        size={24}
      />
    </div>
  );
}
