import { cx } from "@/components/ui/cx";

type SkeletonProps = {
  /** Size and radius utilities, e.g. `h-4 w-40` or `h-33 w-full`. */
  readonly className?: string;
  /** Announce loading to assistive tech; omit for purely decorative bars. */
  readonly label?: string;
};

/**
 * Loading placeholder (not drawn in Figma). `Elevated` fill with the Tailwind
 * pulse; the global reduced-motion rule stops the animation. Compose table or
 * grid loading states by repeating it — never a full-page overlay.
 */
export function Skeleton({ className, label }: SkeletonProps) {
  return (
    <div
      aria-hidden={label ? undefined : true}
      className={cx("animate-pulse rounded-md bg-elevated", className)}
      role={label ? "status" : undefined}
    >
      {label && <span className="sr-only">{label}</span>}
    </div>
  );
}
