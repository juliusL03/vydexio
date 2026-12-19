import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/toast/Toast";
import { AccountLicensePage } from "@/routes/account-license";
import { LOCAL_ENTITLEMENT } from "@/routes/account-license/account-model";
import { BILLING_UNAVAILABLE } from "@/routes/future-pricing/pricing-model";
import { FuturePricingPage } from ".";
import type { AppInfo, Entitlement } from "@/types/ipc";

const APP_INFO: AppInfo = { version: "0.1.0", os: "macos", arch: "aarch64" };

const { invokeSpy } = vi.hoisted(() => ({ invokeSpy: vi.fn() }));

vi.mock("@/lib/ipc", () => ({
  invokeCommand: invokeSpy,
  normalizeError: (error: unknown) => ({
    code: "E_INTERNAL",
    message: error instanceof Error ? error.message : "IPC failed",
    retryable: true,
  }),
}));

function renderPricingOnly() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/pricing"]}>
        <Routes>
          <Route element={<FuturePricingPage />} path="/pricing" />
          <Route element={<div>Account route</div>} path="/account" />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return { fetchSpy };
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => {
        void navigate(-1);
      }}
      type="button"
    >
      Go back
    </button>
  );
}

function renderAccountToPricing() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/account"]}>
        <ToastProvider>
          <BackButton />
          <Routes>
            <Route element={<AccountLicensePage />} path="/account" />
            <Route element={<FuturePricingPage />} path="/pricing" />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  invokeSpy.mockImplementation((command: string) => {
    if (command === "get_entitlement") return LOCAL_ENTITLEMENT satisfies Entitlement;
    if (command === "get_app_info") return APP_INFO satisfies AppInfo;
    throw new Error(`Unexpected IPC command: ${command}`);
  });
});

afterEach(() => {
  invokeSpy.mockReset();
  vi.restoreAllMocks();
});

describe("Future Pricing page", () => {
  it("renders the verbatim Figma copy with no invented price, date, or email capture", () => {
    renderPricingOnly();

    expect(screen.getByRole("heading", { name: "A plan for what’s next." })).toBeInTheDocument();
    expect(
      screen.getByText(/Design preview only · Commercial options are planned for a future release/),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Price TBD")).toHaveLength(3);
    expect(screen.getByText("per month · recurring")).toBeInTheDocument();
    expect(screen.getByText("per year · one annual payment")).toBeInTheDocument();
    expect(screen.getByText("one-time payment")).toBeInTheDocument();
    expect(screen.getByText("Not available to purchase yet.")).toBeInTheDocument();
    expect(screen.getByText("PLANNED FOR A FUTURE RELEASE")).toBeInTheDocument();
    expect(screen.getAllByText("Coming soon")).toHaveLength(3);
    expect(screen.queryByText(/\$\s?\d/)).not.toBeInTheDocument();
    expect(screen.queryByText(/join the waitlist|notify me/i)).not.toBeInTheDocument();
    expect(document.querySelector("input[type=email]")).toBeNull();
    expect(document.querySelector("form")).toBeNull();
  });

  it("mounts and toggles with zero invoke and zero fetch calls", async () => {
    const user = userEvent.setup();
    const { fetchSpy } = renderPricingOnly();

    expect(
      await screen.findByRole("heading", { name: "A plan for what’s next." }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yearly" }));
    await user.click(screen.getByRole("button", { name: "Monthly" }));

    expect(invokeSpy).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("swaps only the highlighted plan and supports arrow keys", async () => {
    const user = userEvent.setup();
    renderPricingOnly();

    const toggle = screen.getByRole("group", { name: "Billing period" });
    const monthly = within(toggle).getByRole("button", { name: "Monthly" });
    const yearly = within(toggle).getByRole("button", { name: "Yearly" });
    const monthlyCard = screen.getByRole("region", { name: "Pro Monthly plan" });
    const yearlyCard = screen.getByRole("region", { name: "Pro Yearly plan" });

    expect(monthly).toHaveAttribute("aria-pressed", "true");
    expect(yearly).toHaveAttribute("aria-pressed", "false");
    expect(monthlyCard).toHaveClass("border-primary");
    expect(yearlyCard).toHaveClass("border-border");

    await user.click(yearly);
    expect(yearly).toHaveAttribute("aria-pressed", "true");
    expect(monthlyCard).toHaveClass("border-border");
    expect(yearlyCard).toHaveClass("border-primary");
    expect(screen.getAllByText("Price TBD")).toHaveLength(3);

    monthly.focus();
    await user.keyboard("{ArrowRight}");
    expect(yearly).toHaveAttribute("aria-pressed", "true");
    expect(document.activeElement).toBe(yearly);
    await user.keyboard("{ArrowLeft}");
    expect(monthly).toHaveAttribute("aria-pressed", "true");
    expect(document.activeElement).toBe(monthly);
  });

  it("keeps every purchase control disabled, unexplained-by-nothing, and out of the tab order", () => {
    renderPricingOnly();

    const purchaseButtons = screen.getAllByRole("button", {
      name: /^Preview (Monthly|Yearly|Lifetime)\. Purchasing is not available yet$/,
    });
    expect(purchaseButtons).toHaveLength(3);

    for (const button of purchaseButtons) {
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("tabindex", "-1");
      const describedBy = button.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      expect(document.getElementById(describedBy as string)).toHaveTextContent(
        "Purchasing is not available yet",
      );
    }

    const billing = screen.getByRole("button", { name: /^Future billing\./ });
    expect(billing).toBeDisabled();
    expect(billing).toHaveAttribute("tabindex", "-1");
    const billingDescribedBy = billing.getAttribute("aria-describedby");
    expect(billingDescribedBy).toBeTruthy();
    expect(document.getElementById(billingDescribedBy as string)).toHaveTextContent(
      BILLING_UNAVAILABLE,
    );
    expect(screen.queryByRole("button", { name: "Manage subscription" })).not.toBeInTheDocument();
  });

  it("uses only internal navigation and no new windows", () => {
    renderPricingOnly();

    const links = screen.getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute("href")).toMatch(/^\//);
      expect(link).not.toHaveAttribute("target", "_blank");
    }
    expect(document.querySelector("[target='_blank']")).toBeNull();
  });

  it("supports Account → Pricing → toggle → back navigation", async () => {
    const user = userEvent.setup();
    renderAccountToPricing();

    expect(
      await screen.findByRole("heading", { name: "A workspace that belongs to you." }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Preview future plans" }));

    expect(
      await screen.findByRole("heading", { name: "A plan for what’s next." }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yearly" }));
    expect(
      within(screen.getByRole("group", { name: "Billing period" })).getByRole("button", {
        name: "Yearly",
      }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Go back" }));
    expect(
      await screen.findByRole("heading", { name: "A workspace that belongs to you." }),
    ).toBeInTheDocument();
  });
});
