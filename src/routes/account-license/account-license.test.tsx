import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast/Toast";
import { DISABLED_REASONS, LOCAL_ENTITLEMENT } from "@/routes/account-license/account-model";
import { AccountLicensePage } from ".";
import type { AppInfo, Entitlement } from "@/types/ipc";

const APP_INFO: AppInfo = { version: "0.1.0", os: "macos", arch: "aarch64" };

const { invokeSpy, writeTextSpy } = vi.hoisted(() => ({
  invokeSpy: vi.fn(),
  writeTextSpy: vi.fn(),
}));

vi.mock("@/lib/ipc", () => ({
  invokeCommand: invokeSpy,
  normalizeError: (error: unknown) => ({
    code: "E_INTERNAL",
    message: error instanceof Error ? error.message : "IPC failed",
    retryable: true,
  }),
}));

function invokedCommands(): string[] {
  return (invokeSpy.mock.calls as unknown[][]).map(([command]) => String(command));
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/account"]}>
        <ToastProvider>
          <Routes>
            <Route element={<AccountLicensePage />} path="/account" />
            <Route element={<div>Pricing route</div>} path="/pricing" />
            <Route element={<div>Settings route</div>} path="/settings" />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { fetchSpy };
}

beforeEach(() => {
  invokeSpy.mockImplementation((command: string) => {
    if (command === "get_entitlement") return LOCAL_ENTITLEMENT satisfies Entitlement;
    if (command === "get_app_info") return APP_INFO satisfies AppInfo;
    throw new Error(`Unexpected IPC command: ${command}`);
  });
  writeTextSpy.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: writeTextSpy },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("Account & License page", () => {
  it("renders the free local plan, assurance copy, and no price or false promise", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "A workspace that belongs to you." }),
    ).toBeInTheDocument();
    expect(screen.getByText("Free initial experience")).toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Everything you need to begin.")).toBeInTheDocument();
    expect(screen.getByText("No payment details required")).toBeInTheDocument();
    expect(screen.getByText("Design concept only · No checkout or billing")).toBeInTheDocument();
    expect(screen.getByText(/Your media stays yours/)).toBeInTheDocument();
    expect(screen.queryByText(/\$|per month|Free forever|unlimited/i)).not.toBeInTheDocument();
  });

  it("makes only the two designed IPC calls and performs no network request", async () => {
    const { fetchSpy } = renderPage();

    expect(await screen.findByText("Everything you need to begin.")).toBeInTheDocument();
    await waitFor(() => expect(invokeSpy).toHaveBeenCalledTimes(2));
    expect(invokedCommands().sort()).toEqual(["get_app_info", "get_entitlement"]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("renders future actions disabled, out of the tab order, with a reason", async () => {
    renderPage();
    await screen.findByText("Everything you need to begin.");

    const signIn = screen.getByRole("button", { name: "Sign in" });
    const activate = screen.getByRole("button", { name: "Activate license" });

    for (const [button, reason] of [
      [signIn, DISABLED_REASONS.signIn],
      [activate, DISABLED_REASONS.activate],
    ] as const) {
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("tabindex", "-1");
      const describedBy = button.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      const tooltip = document.getElementById(describedBy as string);
      expect(tooltip).toHaveTextContent(reason);
    }
    expect(screen.getAllByText("Coming soon")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Manage subscription" })).not.toBeInTheDocument();
  });

  it("links to Pricing and Settings without a checkout", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Everything you need to begin.");

    const pricing = screen.getByRole("link", { name: "Preview future plans" });
    const storage = screen.getByRole("link", { name: "Storage settings" });
    expect(pricing).toHaveAttribute("href", "/pricing");
    expect(storage).toHaveAttribute("href", "/settings");

    await user.click(pricing);
    expect(await screen.findByText("Pricing route")).toBeInTheDocument();
  });

  it("copies one-line diagnostics and opens bundled legal notices", async () => {
    const user = userEvent.setup();
    // userEvent installs its own clipboard stub; replace it after setup.
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: writeTextSpy },
    });
    renderPage();
    await screen.findByText("VYDEXIO 0.1.0 · MVP preview");

    await user.click(screen.getByRole("button", { name: "Copy diagnostics" }));
    expect(writeTextSpy).toHaveBeenCalledWith("0.1.0 · macOS · aarch64");
    expect(await screen.findByText("Diagnostics copied")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "View notices" }));
    const dialog = await screen.findByRole("dialog", { name: "Legal information" });
    expect(within(dialog).getByText(/licenses\/THIRD_PARTY_NOTICES\.md/)).toBeInTheDocument();
    expect(invokedCommands().sort()).toEqual(["get_app_info", "get_entitlement"]);
  });
});
