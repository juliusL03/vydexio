import type { IconName } from "@/components/ui/icon/Icon";

export type NavItem = {
  readonly to: string;
  readonly label: string;
  readonly icon: IconName;
  readonly end?: boolean;
};

/** Sidebar order and labels are measured from `3:282` (y128 → 336, pitch 52). */
export const primaryNav: readonly NavItem[] = [
  { to: "/browser", label: "Browser", icon: "link" },
  { to: "/", label: "Overview", icon: "home", end: true },
  { to: "/new-download", label: "New Download", icon: "plus" },
  { to: "/queue", label: "Download Queue", icon: "download" },
  { to: "/history", label: "History", icon: "history" },
  { to: "/library", label: "Media Library", icon: "library" },
  { to: "/playlists", label: "Playlists", icon: "list" },
];

/** After the divider at y388. */
export const secondaryNav: readonly NavItem[] = [
  { to: "/settings", label: "Settings", icon: "settings" },
  { to: "/account", label: "Account & License", icon: "user" },
];

/** Mirrors React Router's `NavLink` matching so roving tabindex agrees with the active row. */
export function isNavItemActive(pathname: string, item: NavItem): boolean {
  if (pathname === item.to) {
    return true;
  }
  return item.end !== true && pathname.startsWith(`${item.to}/`);
}

/** Window header title per route, read verbatim from each screen's `Page title` node. */
export const routeTitles: Readonly<Record<string, string>> = {
  "/browser": "Browser",
  "/": "Overview",
  "/new-download": "New Download",
  "/queue": "Download Queue",
  "/history": "History",
  "/library": "Media Library",
  "/playlists": "Playlists",
  "/settings": "Settings",
  "/account": "Account & License",
  "/pricing": "Account & License / Pricing concept",
  "/dev/components": "Component gallery",
};
