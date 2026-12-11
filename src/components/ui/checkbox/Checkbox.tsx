import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/icon/Icon";

type CheckboxProps = {
  readonly label?: ReactNode;
  readonly description?: string;
  readonly ref?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size">;

/**
 * **Inferred** — `PAGE 02` has no checkbox node (`Checkbox`/`Radio/Switch` are
 * listed as inferred in `COMPONENT_CATALOG.md`). Uses the native input so form
 * semantics, keyboard and `:checked` styling come for free; colours are tokens.
 */
export function Checkbox({
  label,
  description,
  disabled = false,
  className,
  ...rest
}: CheckboxProps) {
  return (
    <label
      className={cx(
        "inline-flex items-start gap-2 text-body text-text",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <span className="relative mt-0.5 inline-flex size-4 shrink-0">
        <input
          className="peer size-4 appearance-none rounded-[4px] border border-border bg-transparent transition-colors duration-[120ms] checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed"
          disabled={disabled}
          type="checkbox"
          {...rest}
        />
        <Icon
          className="pointer-events-none absolute inset-0 text-text opacity-0 peer-checked:opacity-100"
          name="check"
          size={16}
        />
      </span>
      {(label !== undefined || description !== undefined) && (
        <span className="flex min-w-0 flex-col">
          {label !== undefined && <span>{label}</span>}
          {description !== undefined && (
            <span className="text-caption text-text-secondary">{description}</span>
          )}
        </span>
      )}
    </label>
  );
}
