import { Button } from "@/components/ui/button/Button";
import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

type EmptyStateProps = {
  readonly icon: IconName;
  readonly title: string;
  readonly description: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  /**
   * `default` is the tall History/Library panel (`3:4679`/`3:4885`); `inline` is
   * the measured Overview recents placeholder `3:4464` (48px vertical padding,
   * 32px icon, 20px title).
   */
  readonly variant?: "default" | "inline";
  readonly className?: string;
};

const VARIANTS = {
  default: {
    root: "gap-4 px-6 py-36",
    icon: 40,
    title: "text-empty-title",
    description: "text-body",
    action: "mt-1 w-44",
  },
  inline: {
    root: "gap-4 px-6 py-12",
    icon: 32,
    title: "text-h3",
    description: "text-label",
    action: "mt-1 w-40",
  },
} as const;

/**
 * `3:4679` (History), `3:4885` (Media Library) and `3:4464` (Overview recents):
 * full-width `Surface` panel, 1px `Border`, 12px radius, centred icon, title,
 * `Secondary` description and an optional primary action. The default 144px
 * vertical padding centres the block inside the 475px content area.
 */
export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  variant = "default",
  className,
}: EmptyStateProps) {
  const styles = VARIANTS[variant];

  return (
    <div
      className={cx(
        "flex flex-col items-center overflow-clip rounded-lg border border-border bg-surface text-center",
        styles.root,
        className,
      )}
    >
      <Icon className="text-text-secondary" name={icon} size={styles.icon} />
      <h2 className={cx("font-semibold text-text", styles.title)}>{title}</h2>
      <p className={cx("max-w-[423px] text-text-secondary", styles.description)}>{description}</p>
      {actionLabel && (
        <Button className={styles.action} onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
