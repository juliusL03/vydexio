import { NavGroup } from "./NavGroup";
import { ProfileGuest } from "./ProfileGuest";
import { StorageSummary } from "./StorageSummary";
import { Wordmark } from "./Wordmark";
import { primaryNav, secondaryNav } from "./navigation";

/** Fixed 224px rail (`3:282`): wordmark, nav groups, then the local panel at the bottom. */
export function Sidebar() {
  return (
    <aside
      aria-label="Sidebar"
      className="flex min-h-0 w-56 shrink-0 flex-col gap-2 border-r border-border bg-sidebar p-4"
    >
      <Wordmark />

      <p className="flex h-8 items-start text-[10px] leading-[1.5] font-semibold text-text-secondary">
        WORKSPACE
      </p>

      <NavGroup items={primaryNav} label="Primary" />

      <div aria-hidden="true" className="h-px w-full bg-border" />

      <NavGroup items={secondaryNav} label="Secondary" />

      <div className="flex min-h-0 flex-1 flex-col justify-end gap-4">
        <StorageSummary />
        <ProfileGuest />
      </div>
    </aside>
  );
}
