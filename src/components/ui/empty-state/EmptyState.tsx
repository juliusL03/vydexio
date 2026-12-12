import { Button } from "@/components/ui/button/Button";
import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

type EmptyStateProps = {
  readonly icon: IconName;
  readonly title: string;
  readonly description: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly className?: string;
};

/**
 * `3:4679` (History) and `3:4885` (Media Library): full-width `Surface` panel,
 * 1px `Border`, 12px radius, centred 40px icon, 24px/600 title, 14px `Secondary`
 * description and an optional 176×40 primary action. The 144px vertical padding
 * is what centres the block inside the 475px content area.
 */
export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col items-center gap-4 overflow-clip rounded-lg border border-border bg-surface px-6 py-36 text-center",
        className,
      )}
    >
      <Icon className="text-text-secondary" name={icon} size={40} />
      <h2 className="text-empty-title font-semibold text-text">{title}</h2>
      <p className="max-w-[423px] text-body text-text-secondary">{description}</p>
      {actionLabel && (
        <Button className="mt-1 w-44" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
