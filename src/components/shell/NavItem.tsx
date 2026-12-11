import type { KeyboardEvent } from "react";
import { NavLink } from "react-router-dom";
import { Icon } from "@/components/ui/icon/Icon";
import type { NavItem as NavItemModel } from "./navigation";

type NavItemProps = {
  readonly item: NavItemModel;
  readonly tabIndex: number;
  readonly linkRef: (element: HTMLAnchorElement | null) => void;
  readonly onFocus: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLAnchorElement>) => void;
};

/**
 * 192×44 nav row (`3:292`): 24px icon, 8px gap, 16px left inset, 8px radius.
 * The measured active state uses `Selection` + a white label; the icon stays
 * `Secondary` in the Figma instance.
 */
export function NavItem({ item, tabIndex, linkRef, onFocus, onKeyDown }: NavItemProps) {
  return (
    <NavLink
      ref={linkRef}
      aria-label={item.label}
      className={({ isActive }) =>
        [
          "group flex h-11 w-full items-center gap-2 rounded-md pr-3 pl-4 text-body font-medium transition-colors duration-[120ms]",
          isActive
            ? "bg-selection text-text"
            : "text-text-secondary hover:bg-elevated hover:text-text",
        ].join(" ")
      }
      end={item.end ?? false}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      tabIndex={tabIndex}
      to={item.to}
    >
      <Icon className="text-text-secondary" name={item.icon} size={24} />
      <span className="truncate">{item.label}</span>
    </NavLink>
  );
}
