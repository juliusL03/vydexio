import { Link } from "react-router-dom";
import { Icon } from "@/components/ui/icon/Icon";

/** Guest profile `3:335`: 192×56, 24px icon, 16px gap, 12px/10px type. */
export function ProfileGuest() {
  return (
    <Link
      aria-label="Local workspace profile — open Account and License"
      className="flex h-14 w-full items-center gap-4 rounded-md transition-colors duration-[120ms] hover:bg-elevated"
      to="/account"
    >
      <Icon className="text-text-secondary" name="user" size={24} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-caption font-medium text-text">Local workspace</span>
        <span className="truncate text-micro font-normal text-text-secondary">
          Free · No account needed
        </span>
      </span>
    </Link>
  );
}
