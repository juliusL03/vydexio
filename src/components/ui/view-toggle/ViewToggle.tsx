import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

export type ViewMode = "grid" | "list";

const OPTIONS: ReadonlyArray<{
  readonly mode: ViewMode;
  readonly icon: IconName;
  readonly label: string;
}> = [
  { mode: "grid", icon: "grid", label: "Grid view" },
  { mode: "list", icon: "list", label: "List view" },
];

type ViewToggleProps = {
  readonly value: ViewMode;
  readonly onChange: (mode: ViewMode) => void;
  /** Accessible name for the group; defaults to "View". */
  readonly label?: string;
  readonly className?: string;
};

/**
 * Two-state segmented control from `3:3350`/`3:3354`: 40×40 `Elevated` squares,
 * 8px radius, 18px icon and a 16px gap. The frames show only the resting state,
 * so the selected treatment (`Selection` fill + `Primary` icon) is inferred.
 */
export function ViewToggle({ value, onChange, label = "View", className }: ViewToggleProps) {
  return (
    <div aria-label={label} className={cx("flex items-center gap-4", className)} role="group">
      {OPTIONS.map((option) => {
        const selected = value === option.mode;
        return (
          <button
            aria-label={option.label}
            aria-pressed={selected}
            className={cx(
              "flex size-10 items-center justify-center rounded-md transition-colors duration-[120ms]",
              selected
                ? "bg-selection text-primary"
                : "bg-elevated text-text-secondary hover:text-text",
            )}
            key={option.mode}
            onClick={() => {
              onChange(option.mode);
            }}
            type="button"
          >
            <Icon name={option.icon} size={18} />
          </button>
        );
      })}
    </div>
  );
}
