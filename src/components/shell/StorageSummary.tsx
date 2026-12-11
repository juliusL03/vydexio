import { Link } from "react-router-dom";
import { Icon } from "@/components/ui/icon/Icon";

/** Storage summary `3:329`: 192×103, `Surface`, 12px radius, 16px padding. */
export function StorageSummary() {
  return (
    <Link
      aria-label="Storage: 18.4 GB of 256 GB used — open settings"
      className="flex w-full flex-col gap-2 rounded-lg bg-surface p-4 transition-colors duration-[120ms] hover:bg-elevated"
      to="/settings"
    >
      <Icon className="text-text-secondary" name="folder" size={20} />
      <span className="text-caption font-medium text-text">Everything stays local</span>
      <span className="text-overline font-normal text-text-secondary">18.4 GB of 256 GB used</span>
    </Link>
  );
}
