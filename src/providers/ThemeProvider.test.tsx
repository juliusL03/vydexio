import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WindowHeader } from "@/components/shell/WindowHeader";
import { ToastProvider } from "@/components/ui/toast/Toast";
import * as ipc from "@/lib/ipc";
import { ThemeProvider } from "./ThemeProvider";
import type { Settings, Theme } from "@/types/ipc";

const BASE_SETTINGS: Settings = {
  theme: "dark",
  downloadFolder: "/tmp/downloads",
  concurrency: 2,
  defaultVideoQuality: "ask",
  defaultAudioFormat: "ask",
  keepTempFiles: false,
  autoIndexLibrary: true,
  notifications: true,
  checkUpdates: true,
};

function mockMatchMedia(prefersLight: boolean) {
  let listener: (() => void) | null = null;
  const media = {
    matches: prefersLight,
    media: "(prefers-color-scheme: light)",
    addEventListener: (_: string, next: () => void) => {
      listener = next;
    },
    removeEventListener: () => {
      listener = null;
    },
  };
  vi.stubGlobal("matchMedia", () => media);
  return (light: boolean) => {
    media.matches = light;
    listener?.();
  };
}

function renderHeader(initialTheme: Theme = "dark") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData(["settings"], { ...BASE_SETTINGS, theme: initialTheme });
  vi.spyOn(ipc, "invokeCommand").mockImplementation((command, args) => {
    if (command === "get_settings")
      return Promise.resolve({ ...BASE_SETTINGS, theme: initialTheme });
    if (command === "update_settings") {
      return Promise.resolve({
        ...BASE_SETTINGS,
        ...(args as { patch: Partial<Settings> }).patch,
      });
    }
    return Promise.resolve(null);
  });

  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ThemeProvider>
          <MemoryRouter>
            <WindowHeader />
          </MemoryRouter>
        </ThemeProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    mockMatchMedia(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("applies the persisted theme to the document root", async () => {
    renderHeader("light");

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("light");
    });
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeEnabled();
  });

  it("toggles from the header and persists the new theme", async () => {
    const user = userEvent.setup();
    renderHeader("dark");

    expect(document.documentElement.dataset.theme).toBe("dark");
    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeInTheDocument();
    expect(ipc.invokeCommand).toHaveBeenCalledWith("update_settings", {
      patch: { theme: "light" },
    });
  });

  it("follows the OS scheme when theme is system", async () => {
    const notify = mockMatchMedia(false);
    renderHeader("system");

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("dark");
    });
    notify(true);
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("light");
    });
  });

  it("rolls back the theme when persistence fails", async () => {
    const user = userEvent.setup();
    renderHeader("dark");
    vi.mocked(ipc.invokeCommand).mockImplementation((command) => {
      if (command === "get_settings") return Promise.resolve({ ...BASE_SETTINGS, theme: "dark" });
      return Promise.reject(
        Object.assign(new Error("Could not save settings."), {
          code: "E_INTERNAL",
          retryable: true,
        }),
      );
    });

    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("dark");
    });
    expect(screen.getByText("Could not save settings.")).toBeInTheDocument();
  });
});
