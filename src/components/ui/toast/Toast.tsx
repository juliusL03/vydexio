import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon/Icon";
import { ToastContext, type ToastInput, type ToastTone } from "@/components/ui/toast/toast-context";

type ToastRecord = ToastInput & { readonly id: number };

const TONES: Readonly<Record<ToastTone, { readonly title: string; readonly icon: IconName }>> = {
  success: { title: "text-success", icon: "check" },
  warning: { title: "text-warning", icon: "warning" },
  info: { title: "text-primary-hover", icon: "bell" },
  danger: { title: "text-error", icon: "warning" },
};

export const TOAST_DURATION_MS = 4000;
export const TOAST_LIMIT = 3;

/**
 * Transient feedback from `3:5051`/`3:5062`/`3:5073`: 448px `Surface` card,
 * 1px `Border`, 12px radius, 16px padding, 13px/600 tone-coloured title and a
 * 12px `Secondary` line. Auto-dismisses after 4s, keeps at most three, and is
 * announced through a polite live region (placement is inferred).
 */
export function ToastProvider({ children }: { readonly children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((input: ToastInput) => {
    const id = nextId.current;
    nextId.current += 1;
    setToasts((current) => [...current.slice(-(TOAST_LIMIT - 1)), { ...input, id }]);
    return id;
  }, []);

  return (
    <ToastContext.Provider value={{ dismiss, toast }}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed right-6 bottom-6 z-50 flex w-[448px] max-w-[calc(100vw-3rem)] flex-col gap-3"
      >
        {toasts.map((item) => (
          <ToastCard key={item.id} onDismiss={dismiss} toast={item} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({
  toast,
  onDismiss,
}: {
  readonly toast: ToastRecord;
  readonly onDismiss: (id: number) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [onDismiss, toast.id]);

  const tone = TONES[toast.tone ?? "info"];

  return (
    <div className="pointer-events-auto flex items-start gap-4 rounded-lg border border-border bg-surface p-4">
      <Icon className="text-text-secondary" name={toast.icon ?? tone.icon} size={24} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className={`text-label font-semibold ${tone.title}`}>{toast.title}</p>
        {toast.description && (
          <p className="text-caption text-text-secondary">{toast.description}</p>
        )}
      </div>
      <button
        aria-label="Dismiss notification"
        className="flex size-5 shrink-0 items-center justify-center rounded-sm text-text-secondary transition-colors duration-[120ms] hover:bg-elevated hover:text-text"
        onClick={() => onDismiss(toast.id)}
        type="button"
      >
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}
