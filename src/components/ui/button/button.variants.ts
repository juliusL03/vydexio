import { cx } from "@/components/ui/cx";

/** Five Figma variants: Primary, Hover, Secondary, Danger, Disabled (`3:84`–`3:92`). Hover is a CSS state. */
export type ButtonVariant = "primary" | "secondary" | "danger";

const base =
  "inline-flex h-10 select-none items-center justify-center gap-2 rounded-md px-4 text-label font-semibold " +
  "transition-colors duration-[120ms] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary " +
  "disabled:pointer-events-none disabled:bg-elevated disabled:text-text-secondary";

const variants: Readonly<Record<ButtonVariant, string>> = {
  primary: "bg-primary text-text hover:bg-primary-hover",
  secondary: "bg-elevated text-text hover:bg-border",
  danger: "bg-error text-background hover:bg-error/90",
};

export function buttonClasses(variant: ButtonVariant, fullWidth: boolean): string {
  return cx(base, variants[variant], fullWidth && "w-full");
}
