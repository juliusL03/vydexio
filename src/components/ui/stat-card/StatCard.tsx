import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

export type StatCardTone = "default" | "success" | "primary";

const TONE_TEXT: Readonly<Record<StatCardTone, string>> = {
  default: "text-text",
  success: "text-success",
  primary: "text-primary-hover",
};

const TONE_ICON: Readonly<Record<StatCardTone, string>> = {
  default: "text-text-secondary",
  success: "text-success",
  primary: "text-primary-hover",
};

type StatCardProps = {
  readonly label: string;
  readonly value: number | string;
  readonly icon: IconName;
  /** One supporting line, e.g. "18.4 GB saved to your device". */
  readonly caption?: string;
  readonly tone?: StatCardTone;
  readonly className?: string;
};

/**
 * Overview summary card from `3:1256`: `Surface`, 1px `Border`, 12px radius,
 * 24px padding, 8px gap. Label 13px `Secondary` with an 18px icon on the right,
 * value 30px/600 with tabular numerals, caption 12px `Secondary`.
 */
export function StatCard({
  label,
  value,
  icon,
  caption,
  tone = "default",
  className,
}: StatCardProps) {
  return (
    <div
      className={cx(
        "flex flex-col gap-2 overflow-clip rounded-lg border border-border bg-surface p-6",
        className,
      )}
    >
      <div className="flex items-start gap-4">
        <span className="min-w-0 flex-1 text-label text-text-secondary">{label}</span>
        <Icon className={TONE_ICON[tone]} name={icon} size={18} />
      </div>

      <span className={cx("text-h1 font-semibold tabular-nums", TONE_TEXT[tone])}>{value}</span>

      {caption && <span className="text-caption text-text-secondary">{caption}</span>}
    </div>
  );
}
