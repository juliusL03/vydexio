import { cx } from "@/components/ui/cx";

/** The six states drawn at `3:102`–`3:112`. */
export type BadgeStatus =
  "downloading" | "completed" | "paused" | "failed" | "waiting" | "coming-soon";

const labels: Readonly<Record<BadgeStatus, string>> = {
  downloading: "Downloading",
  completed: "Completed",
  paused: "Paused",
  failed: "Failed",
  waiting: "Waiting",
  "coming-soon": "Coming soon",
};

/**
 * Measured colours: downloading and coming-soon use the `Hover` violet,
 * completed `Success`, paused `Warning`, failed `Error`, waiting `Secondary`.
 */
const colors: Readonly<Record<BadgeStatus, string>> = {
  downloading: "text-primary-hover",
  completed: "text-success",
  paused: "text-warning",
  failed: "text-error",
  waiting: "text-text-secondary",
  "coming-soon": "text-primary-hover",
};

type BadgeProps = {
  readonly status: BadgeStatus;
  /** Overrides the designed label; the colour still comes from `status`. */
  readonly label?: string;
  readonly dot?: boolean;
  /** Mark the badge as a live region when its text can change under the user. */
  readonly live?: boolean;
  readonly className?: string;
};

/** 112×28 pill on `Elevated` (`3:114`): 12px/500 label, 8px radius. */
export function Badge({ status, label, dot = false, live = false, className }: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex h-7 min-w-28 items-center justify-center gap-2 rounded-md bg-elevated px-2 text-caption font-medium whitespace-nowrap",
        colors[status],
        className,
      )}
      role={live ? "status" : undefined}
    >
      {dot && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />}
      {label ?? labels[status]}
    </span>
  );
}
