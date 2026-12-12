import { createContext, useContext } from "react";
import type { IconName } from "@/components/ui/icon/Icon";

export type ToastTone = "success" | "warning" | "info" | "danger";

export type ToastInput = {
  readonly title: string;
  readonly description?: string;
  readonly tone?: ToastTone;
  /** Overrides the tone's default icon. */
  readonly icon?: IconName;
};

export type ToastApi = {
  readonly toast: (input: ToastInput) => number;
  readonly dismiss: (id: number) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) {
    throw new Error("useToast must be used inside a ToastProvider");
  }
  return api;
}
