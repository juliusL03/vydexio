import type { IconName } from "@/components/ui/icon/Icon";
import { Icon } from "@/components/ui/icon/Icon";

type IconButtonProps = {
  readonly label: string;
  readonly icon: IconName;
  readonly onClick?: () => void;
  readonly disabled?: boolean;
};

/** 32×32 header button (`3:350`/`3:354`/`3:358`): 18px icon, 8px radius. */
export function IconButton({ label, icon, onClick, disabled = false }: IconButtonProps) {
  return (
    <button
      aria-label={label}
      className="flex size-8 items-center justify-center rounded-md text-text-secondary transition-colors duration-[120ms] hover:bg-elevated hover:text-text disabled:pointer-events-none disabled:opacity-50"
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      <Icon name={icon} size={18} />
    </button>
  );
}
