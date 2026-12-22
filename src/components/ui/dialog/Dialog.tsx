import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type DialogProps = {
  readonly open: boolean;
  /** Called for Escape, the close button and a scrim click; the caller owns the state. */
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: ReactNode;
  readonly icon?: IconName;
  /** Extra body content between the description and the actions (e.g. folder preview). */
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  /**
   * Element focused when the dialog opens. Destructive dialogs point this at the
   * safe action so Enter never confirms the destructive one by default.
   */
  readonly initialFocusRef?: RefObject<HTMLElement | null>;
  readonly closeLabel?: string;
  readonly className?: string;
};

/**
 * Modal dialog from `3:4907`–`3:5031` (and the `3:232`/`3:237` types): centred
 * 480px panel, `Surface` fill, 1px `Border`, 16px radius, 32px padding, 16px gaps.
 * The title is 22px/600 and the body 14px/400 `Secondary`.
 *
 * Behaviour is inferred (no prototype was readable): portal to `document.body`,
 * Tab/Shift+Tab trap, Escape and scrim close, focus restored on unmount, and a
 * body scroll lock through a class (inline styles are blocked by the CSP).
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  children,
  actions,
  initialFocusRef,
  closeLabel = "Close dialog",
  className,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      return;
    }

    restoreRef.current = document.activeElement as HTMLElement | null;
    document.body.classList.add("vy-modal-open");

    const panel = panelRef.current;
    (initialFocusRef?.current ?? panel)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) {
        return;
      }

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((element) => element.tabIndex !== -1);
      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        return;
      }
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("vy-modal-open");
      if (restoreRef.current?.isConnected) {
        restoreRef.current.focus();
      }
    };
  }, [open, initialFocusRef]);

  if (!open) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        aria-describedby={description ? descriptionId : undefined}
        aria-labelledby={titleId}
        aria-modal="true"
        className={cx(
          "flex w-[480px] max-w-full flex-col gap-4 rounded-dialog border border-border bg-surface p-8 outline-none",
          className,
        )}
        ref={panelRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className="flex items-start gap-4">
          {icon && <Icon className="text-text-secondary" name={icon} size={32} />}
          <span className="flex-1" />
          <button
            aria-label={closeLabel}
            className="flex size-6 shrink-0 items-center justify-center rounded-sm text-text-secondary transition-colors duration-[120ms] hover:bg-elevated hover:text-text"
            onClick={onClose}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <h2 className="text-dialog-title font-semibold text-text" id={titleId}>
          {title}
        </h2>

        {description !== undefined && (
          <p className="text-body text-text-secondary" id={descriptionId}>
            {description}
          </p>
        )}

        {children}

        {actions && <div className="flex justify-end gap-4">{actions}</div>}
      </div>
    </div>,
    document.body,
  );
}
