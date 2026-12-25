import { createContext, useContext } from "react";
import type { Theme } from "@/types/ipc";

export type ThemeState = {
  /** Persisted preference (`dark` | `light` | `system`). */
  readonly theme: Theme;
  /** Concrete mode applied to `document.documentElement.dataset.theme`. */
  readonly resolved: "dark" | "light";
  readonly setTheme: (next: Theme) => Promise<boolean>;
  readonly isUpdating: boolean;
};

export const ThemeContext = createContext<ThemeState | null>(null);

export const DEFAULT_THEME_STATE: ThemeState = {
  theme: "dark",
  resolved: "dark",
  setTheme: () => Promise.resolve(false),
  isUpdating: false,
};

/** Falls back to the designed dark defaults outside a ThemeProvider. */
export function useTheme(): ThemeState {
  return useContext(ThemeContext) ?? DEFAULT_THEME_STATE;
}
