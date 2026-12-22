import {
  cloneElement,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

const MenuCloseContext = createContext<() => void>(() => {});

type MenuProps = {
  /** Accessible name for the popover. */
  readonly label: string;
  /** Any focusable trigger; the menu adds `aria-haspopup`/`aria-expanded`. */
  readonly trigger: ReactElement;
  readonly children: ReactNode;
  readonly align?: "start" | "end";
  readonly className?: string;
  readonly panelClassName?: string;
};

/**
 * Anchored popover from `3:5084`/`3:10112`/`3:10127`: `Elevated` surface, 1px
 * `Border`, 12px radius. Behaviour is inferred (no interactive prototype):
 * Arrow keys/Home/End move between items, Escape/Tab/outside click close, and
 * focus returns to the trigger. Items are `MenuItem`, which also closes the menu.
 */
export function Menu({
  label,
  trigger,
  children,
  align = "end",
  className,
  panelClassName,
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) {
      triggerRef.current?.querySelector<HTMLElement>("button, a, [tabindex]")?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        close(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);

  useLayoutEffect(() => {
    if (open) {
      panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([disabled])')?.focus();
    }
  }, [open]);

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === "Tab") {
      close(false);
      return;
    }

    const items = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [],
    );
    if (items.length === 0) {
      return;
    }

    const focusAt = (next: number) => {
      items[next]?.focus();
    };
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusAt((index + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusAt((index - 1 + items.length) % items.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusAt(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusAt(items.length - 1);
    }
  };

  return (
    <span
      className={cx("relative inline-flex", className)}
      onKeyDown={(event) => {
        if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          event.preventDefault();
          setOpen(true);
        }
      }}
      ref={rootRef}
    >
      <span
        className="inline-flex"
        onClick={() => {
          setOpen((value) => !value);
        }}
        ref={triggerRef}
      >
        {cloneElement(trigger as ReactElement<Record<string, unknown>>, {
          "aria-expanded": open,
          "aria-haspopup": "menu",
        })}
      </span>

      {open && (
        <div
          aria-label={label}
          className={cx(
            "absolute top-full z-50 mt-2 flex min-w-[180px] flex-col gap-1 rounded-lg border border-border bg-elevated p-1.5 shadow-lg",
            align === "end" ? "right-0" : "left-0",
            panelClassName,
          )}
          onKeyDown={onPanelKeyDown}
          ref={panelRef}
          role="menu"
        >
          <MenuCloseContext.Provider value={() => close()}>{children}</MenuCloseContext.Provider>
        </div>
      )}
    </span>
  );
}

type MenuItemProps = {
  readonly icon?: IconName;
  readonly tone?: "default" | "danger";
  readonly onSelect?: (() => void) | undefined;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
};

/** A single `role="menuitem"` row; selection closes the menu and restores focus. */
export function MenuItem({
  icon,
  tone = "default",
  onSelect,
  disabled = false,
  className,
  children,
}: MenuItemProps) {
  const close = useContext(MenuCloseContext);

  return (
    <button
      className={cx(
        "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] transition-colors duration-[120ms]",
        "hover:bg-selection focus-visible:bg-selection focus-visible:outline-none",
        "disabled:pointer-events-none disabled:opacity-50",
        tone === "danger" ? "text-danger" : "text-text",
        className,
      )}
      disabled={disabled}
      onClick={() => {
        onSelect?.();
        close();
      }}
      role="menuitem"
      tabIndex={-1}
      type="button"
    >
      {icon && (
        <Icon
          className={tone === "danger" ? "text-danger" : "text-text-secondary"}
          name={icon}
          size={16}
        />
      )}
      {children}
    </button>
  );
}
