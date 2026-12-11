import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { Icon, type IconName } from "@/components/ui/icon/Icon";
import { buttonClasses, type ButtonVariant } from "./button.variants";

type ButtonProps = {
  readonly variant?: ButtonVariant;
  readonly iconLeft?: IconName;
  readonly iconRight?: IconName;
  /** Block interaction and swap the label for a progress spinner. */
  readonly loading?: boolean;
  readonly fullWidth?: boolean;
  readonly children: ReactNode;
  readonly ref?: Ref<HTMLButtonElement>;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">;

/**
 * 160×40 in Figma (`3:84`–`3:92`): 13px/600 label, 8px radius, 8px icon gap.
 * Width comes from content unless `fullWidth` is set, so screens can size it.
 */
export function Button({
  variant = "primary",
  iconLeft,
  iconRight,
  loading = false,
  fullWidth = false,
  disabled = false,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      aria-busy={loading || undefined}
      className={[buttonClasses(variant, fullWidth), className].filter(Boolean).join(" ")}
      disabled={disabled || loading}
      type={type}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="size-[18px] shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        iconLeft && <Icon name={iconLeft} size={18} />
      )}
      <span className="truncate">{children}</span>
      {!loading && iconRight && <Icon name={iconRight} size={18} />}
    </button>
  );
}
