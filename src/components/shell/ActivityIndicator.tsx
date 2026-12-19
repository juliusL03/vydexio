import { Icon } from "@/components/ui/icon/Icon";

type ActivityIndicatorProps = {
  /** `undefined` means the bootstrap request is still in flight. */
  readonly activeDownloads?: number | undefined;
  readonly className?: string;
};

/** Compact live status `3:345`: 16px icon + 12px label, never a spinner alone. */
export function ActivityIndicator({ activeDownloads, className }: ActivityIndicatorProps) {
  const label =
    activeDownloads === undefined
      ? "Checking downloads…"
      : activeDownloads === 0
        ? "No active downloads"
        : activeDownloads === 1
          ? "1 download active"
          : `${activeDownloads} downloads active`;

  return (
    <p
      aria-atomic="true"
      aria-live="polite"
      className={["flex items-center gap-2 text-caption text-text-secondary", className]
        .filter(Boolean)
        .join(" ")}
      role="status"
    >
      <Icon className="text-text-secondary" name="download" size={16} />
      <span className="whitespace-nowrap">{label}</span>
    </p>
  );
}
