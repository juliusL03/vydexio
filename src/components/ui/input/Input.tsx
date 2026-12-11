import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

type InputProps = {
  readonly leadingIcon?: IconName;
  readonly trailingSlot?: ReactNode;
  /** Error border (`3:99`). Mirrors `aria-invalid`; the page supplies the message. */
  readonly error?: boolean;
  readonly ref?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "size">;

/**
 * 360×48 in Figma (`3:95`–`3:99`): `Background` fill, 1px border, 8px radius,
 * 16px left inset, 8px gap, 14px text. Focus paints the border `Primary`; there
 * is no glow in the design, so none is added.
 */
export function Input({
  leadingIcon,
  trailingSlot,
  error = false,
  disabled = false,
  className,
  ...rest
}: InputProps) {
  return (
    <div
      className={cx(
        "flex h-12 w-full items-center gap-2 rounded-md border bg-background pr-3 pl-4 transition-colors duration-[120ms]",
        error ? "border-error" : "border-border focus-within:border-primary",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      {leadingIcon && <Icon className="text-text-secondary" name={leadingIcon} size={20} />}
      <input
        aria-invalid={error || undefined}
        className="h-full min-w-0 flex-1 bg-transparent text-body text-text placeholder:text-text-secondary focus:outline-none disabled:cursor-not-allowed"
        disabled={disabled}
        {...rest}
      />
      {trailingSlot}
    </div>
  );
}
