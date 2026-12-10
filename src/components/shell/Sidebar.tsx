import { NavLink } from "react-router-dom";
import { primaryNav, secondaryNav, type NavItem } from "./navigation";

function NavRow({ item }: { readonly item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.end ?? false}
      className={({ isActive }) =>
        [
          "flex h-11 items-center rounded-md px-3 text-label font-medium transition-colors duration-[120ms]",
          isActive
            ? "bg-selection text-text"
            : "text-text-secondary hover:bg-elevated hover:text-text",
        ].join(" ")
      }
    >
      {item.label}
    </NavLink>
  );
}

export function Sidebar() {
  return (
    <aside aria-label="Sidebar" className="flex min-h-0 flex-col border-r border-border bg-sidebar">
      {/* Wordmark block: x16 y16, 192×64 (DESIGN_SYSTEM §1). */}
      <div className="mx-4 mt-4 flex h-16 items-center gap-[10px]">
        <span
          aria-hidden="true"
          className="flex size-[30px] items-center justify-center rounded-md bg-primary text-title font-bold text-white"
        >
          V
        </span>
        <span className="text-title font-semibold tracking-tight">Vydexio</span>
      </div>

      <p className="mx-4 flex h-8 items-center text-overline font-medium tracking-[0.14em] text-text-secondary uppercase">
        Workspace
      </p>

      <nav aria-label="Primary" className="mx-4 mt-2 flex flex-col gap-2">
        {primaryNav.map((item) => (
          <NavRow key={item.to} item={item} />
        ))}
      </nav>

      <div aria-hidden="true" className="mx-4 my-4 h-px bg-border" />

      <nav aria-label="Secondary" className="mx-4 flex flex-col gap-2">
        {secondaryNav.map((item) => (
          <NavRow key={item.to} item={item} />
        ))}
      </nav>

      {/* Local workspace panel, pinned to the bottom (y501 → 944). */}
      <div className="mt-auto p-4">
        <div className="rounded-lg border border-border bg-surface p-3">
          <p className="text-caption font-medium text-text">Local workspace</p>
          <p className="mt-1 text-caption text-text-secondary">Engine not connected</p>
        </div>
      </div>
    </aside>
  );
}
