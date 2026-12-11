import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "@/components/ui/cx";

type SwitchProps = {
  readonly checked: boolean;
  readonly onChange?: (checked: boolean) => void;
  readonly ref?: Ref<HTMLButtonElement>;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "type" | "role">;

/**
 * 36×20 toggle from `3:14421` (off) and `3:14423` (on): radius 10, 14px thumb
 * inset 3px, track `Border` → `Primary`. Geometry matches the exported SVGs;
 * the control is built from divs so it can animate and expose `role="switch"`.
 */
export function Switch({ checked, onChange, disabled = false, className, ...rest }: SwitchProps) {
  return (
    <button
      aria-checked={checked}
      className={cx(
        "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-[120ms]",
        checked ? "bg-primary" : "bg-border",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
      disabled={disabled}
      onClick={() => {
        onChange?.(!checked);
      }}
      role="switch"
      type="button"
      {...rest}
    >
      <span
        aria-hidden="true"
        className={cx(
          "absolute top-[3px] left-[3px] size-3.5 rounded-full bg-text transition-transform duration-[120ms]",
          checked && "translate-x-4",
        )}
      />
    </button>
  );
}
