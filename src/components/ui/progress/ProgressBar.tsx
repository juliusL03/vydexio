import { cx } from "@/components/ui/cx";

export type ProgressState = "active" | "paused" | "completed";

type ProgressBarProps = {
  /** 0–100. Ignored when `state` is `completed` (the bar is full). */
  readonly value: number;
  readonly state?: ProgressState;
  /** Accessible name, e.g. "Downloading night-drive.mp4". */
  readonly label: string;
  readonly className?: string;
};

function clamp(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, value));
}

/**
 * 280×6 in Figma (`3:214` active, `3:216` paused, `3:218` completed): track
 * `Border`, fill `Primary` / `Warning` / `Success`. Native `<progress>` carries
 * the progressbar semantics and the styling lives in `global.css`.
 */
export function ProgressBar({ value, state = "active", label, className }: ProgressBarProps) {
  const percent = state === "completed" ? 100 : clamp(value);

  return (
    <progress
      aria-label={label}
      className={cx("vy-progress block", className)}
      data-state={state}
      max={100}
      value={percent}
    />
  );
}
