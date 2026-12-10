export type NavItem = {
  readonly to: string;
  readonly label: string;
  readonly end?: boolean;
};

/** Sidebar order is fixed by DESIGN_SYSTEM §1 (y128 → 336, pitch 52). */
export const primaryNav: readonly NavItem[] = [
  { to: "/", label: "Overview", end: true },
  { to: "/new-download", label: "New Download" },
  { to: "/queue", label: "Download Queue" },
  { to: "/history", label: "Download History" },
  { to: "/library", label: "Media Library" },
];

/** After the divider at y388. */
export const secondaryNav: readonly NavItem[] = [
  { to: "/settings", label: "Settings" },
  { to: "/account", label: "Account" },
];

/** Window header title per route (`docs/design/SCREEN_INVENTORY.md`). */
export const routeTitles: Readonly<Record<string, string>> = {
  "/": "Overview",
  "/new-download": "New Download",
  "/queue": "Download Queue",
  "/history": "Download History",
  "/library": "Media Library",
  "/settings": "Settings",
  "/account": "Account & License",
  "/pricing": "Pricing",
};
