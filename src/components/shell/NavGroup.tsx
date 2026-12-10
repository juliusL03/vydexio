import { useRef, useState, type KeyboardEvent } from "react";
import { useLocation } from "react-router-dom";
import { NavItem } from "./NavItem";
import { isNavItemActive, type NavItem as NavItemModel } from "./navigation";

type NavGroupProps = {
  readonly label: string;
  readonly items: readonly NavItemModel[];
};

type Roving = {
  readonly pathname: string;
  readonly index: number;
};

/**
 * Roving-tabindex nav list (DESIGN_SYSTEM §5): one tab stop per group, arrows
 * move between rows, Home/End jump to the ends, and Space activates the row.
 */
export function NavGroup({ label, items }: NavGroupProps) {
  const { pathname } = useLocation();
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const activeIndex = items.findIndex((item) => isNavItemActive(pathname, item));
  const fallbackIndex = activeIndex >= 0 ? activeIndex : 0;
  const [roving, setRoving] = useState<Roving>({ pathname, index: fallbackIndex });

  // Re-derive the stop when navigation happens outside an arrow/focus move.
  const tabStop = roving.pathname === pathname ? roving.index : fallbackIndex;

  function focusAt(index: number) {
    const count = items.length;
    const next = ((index % count) + count) % count;
    setRoving({ pathname, index: next });
    refs.current[next]?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLAnchorElement>, index: number) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusAt(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusAt(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusAt(0);
        break;
      case "End":
        event.preventDefault();
        focusAt(items.length - 1);
        break;
      case " ":
        event.preventDefault();
        refs.current[index]?.click();
        break;
      default:
        break;
    }
  }

  return (
    <nav aria-label={label} className="flex w-full flex-col gap-2">
      {items.map((item, index) => (
        <NavItem
          key={item.to}
          item={item}
          linkRef={(element) => {
            refs.current[index] = element;
          }}
          onFocus={() => {
            setRoving({ pathname, index });
          }}
          onKeyDown={(event) => {
            handleKeyDown(event, index);
          }}
          tabIndex={index === tabStop ? 0 : -1}
        />
      ))}
    </nav>
  );
}
