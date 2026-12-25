import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { useToast } from "@/components/ui/toast/toast-context";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { ThemeContext } from "@/providers/theme-context";
import type { Settings, Theme } from "@/types/ipc";

function systemMode(): "dark" | "light" {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

/**
 * Applies the persisted `Settings.theme` to the document root so both Tailwind
 * semantic tokens and native form controls switch between dark and light.
 * `system` follows `prefers-color-scheme` live; explicit choices are saved via
 * `update_settings` so the choice survives restarts.
 */
export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: () => invokeCommand<Settings>("get_settings"),
    staleTime: 30_000,
  });
  const savedTheme: Theme = settingsQuery.data?.theme ?? "dark";

  // Only set while a persist is in flight; otherwise the saved setting wins.
  const [pendingTheme, setPendingTheme] = useState<Theme | null>(null);
  const theme = pendingTheme ?? savedTheme;
  const [system, setSystem] = useState<"dark" | "light">(systemMode);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setSystem(media.matches ? "light" : "dark");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolved = theme === "system" ? system : theme;
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);

  const setTheme = async (next: Theme): Promise<boolean> => {
    if (next === theme) return true;
    const previous = theme;
    setPendingTheme(next);
    setIsUpdating(true);
    try {
      const updated = await invokeCommand<Settings>("update_settings", {
        patch: { theme: next },
      });
      queryClient.setQueryData(["settings"], updated);
      setPendingTheme(null);
      return true;
    } catch (error: unknown) {
      setPendingTheme(previous);
      toast({ title: normalizeError(error).message, tone: "danger" });
      return false;
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, resolved, setTheme, isUpdating }}>
      {children}
    </ThemeContext.Provider>
  );
}
