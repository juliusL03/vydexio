import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BootstrapContext } from "@/providers/bootstrap-context";
import type { BootstrapState } from "@/providers/bootstrap-context";
import type { AppError, LibraryItem } from "@/types/ipc";
import { createFixtureOverview } from "@/lib/fixtures";
import type { OverviewData } from "@/types/overview";
import { ToastProvider } from "@/components/ui/toast/Toast";
import { validateMediaUrl } from "@/lib/media-url";
import { OverviewPage } from ".";
import { OverviewView } from "./OverviewView";
import { QuickDownloadCard } from "./QuickDownloadCard";
import { RecentList } from "./RecentList";

const RECENT = {
  id: "recent-1",
  path: "/tmp/recent-1.mp4",
  title: "Recent one.mp4",
  mediaKind: "video" as const,
  container: "mp4",
  sizeBytes: 248_000_000,
  width: 1920,
  height: 1080,
  addedAt: Date.now(),
  missing: false,
};

function renderOverview(data: OverviewData) {
  const handlers = {
    onAnalyze: vi.fn(),
    onOpenItem: vi.fn(),
    onRevealItem: vi.fn(),
    onRevealFolder: vi.fn(),
    onOpenLibrary: vi.fn(),
    onViewHistory: vi.fn(),
    onNewDownload: vi.fn(),
  };
  render(
    <ToastProvider>
      <OverviewView data={data} {...handlers} />
    </ToastProvider>,
  );
  return handlers;
}

function renderWithState(state: BootstrapState) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <BootstrapContext.Provider value={state}>
          <OverviewPage />
        </BootstrapContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("validateMediaUrl", () => {
  it("accepts http(s) and rejects other schemes and malformed links", () => {
    expect(validateMediaUrl("https://example.com/a.mp4")).toBeNull();
    expect(validateMediaUrl("http://example.com/a.mp4")).toBeNull();
    expect(validateMediaUrl("ftp://example.com/a.mp4")).toMatch(/http:\/\/ and https:\/\//);
    expect(validateMediaUrl("not a url")).toMatch(/full link/);
  });
});

describe("OverviewView", () => {
  it("renders the normal state with shell stats, recents and workspace card", () => {
    renderOverview(createFixtureOverview("normal"));

    expect(
      screen.getByRole("heading", { level: 2, name: "Your media, ready when you are." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Start with a link" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Total Downloads")).toBeInTheDocument();
    expect(screen.getByText("128")).toBeInTheDocument();
    expect(screen.getByText("124")).toBeInTheDocument();
    expect(screen.getByText("Alpine escape — Official film.mp4")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Your files. Your control." }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Your first download starts here.")).not.toBeInTheDocument();
  });

  it("renders the first-run variant without stats or the workspace card", async () => {
    const user = userEvent.setup();
    const handlers = renderOverview(createFixtureOverview("first-run"));

    expect(screen.getByText("Your first download starts here.")).toBeInTheDocument();
    expect(screen.queryByText("Total Downloads")).not.toBeInTheDocument();
    expect(screen.queryByText("Your files. Your control.")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New Download" }));
    expect(handlers.onNewDownload).toHaveBeenCalledOnce();
  });

  it("keeps the stats and shows an explanatory empty state when recents are empty", () => {
    renderOverview(createFixtureOverview("empty"));

    expect(screen.getByText("Total Downloads")).toBeInTheDocument();
    expect(screen.getByText("No recent files yet")).toBeInTheDocument();
  });

  it("disables quick download when the engine is unavailable", () => {
    renderOverview(createFixtureOverview("engine-unavailable"));

    expect(screen.getByRole("textbox", { name: "Media URL" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Paste" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Analyze Link" })).toBeDisabled();
    expect(screen.getByText(/local engine starts/i)).toBeInTheDocument();
  });
});

describe("QuickDownloadCard", () => {
  it("shows an inline error for unsupported schemes and does not hand off", async () => {
    const user = userEvent.setup();
    const onAnalyze = vi.fn();
    render(
      <ToastProvider>
        <QuickDownloadCard onAnalyze={onAnalyze} />
      </ToastProvider>,
    );

    await user.type(screen.getByRole("textbox", { name: "Media URL" }), "ftp://example.com/a.mp4");
    await user.click(screen.getByRole("button", { name: "Analyze Link" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/Only http:\/\/ and https:\/\//);
    expect(onAnalyze).not.toHaveBeenCalled();
  });

  it("hands a valid URL to the analyze flow", async () => {
    const user = userEvent.setup();
    const onAnalyze = vi.fn();
    render(
      <ToastProvider>
        <QuickDownloadCard onAnalyze={onAnalyze} />
      </ToastProvider>,
    );

    const input = screen.getByRole("textbox", { name: "Media URL" });
    await user.type(input, "https://example.com/a.mp4");
    await user.click(screen.getByRole("button", { name: "Analyze Link" }));

    expect(onAnalyze).toHaveBeenCalledWith("https://example.com/a.mp4");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps Analyze disabled while the field is empty", () => {
    render(
      <ToastProvider>
        <QuickDownloadCard onAnalyze={vi.fn()} />
      </ToastProvider>,
    );

    expect(screen.getByRole("button", { name: "Analyze Link" })).toBeDisabled();
  });

  it("fills the field from the clipboard and focuses it", async () => {
    const user = userEvent.setup();
    const readText = vi.fn().mockResolvedValue("https://example.com/pasted.mp4");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { readText },
    });

    render(
      <ToastProvider>
        <QuickDownloadCard onAnalyze={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Paste" }));

    const input = screen.getByRole("textbox", { name: "Media URL" });
    expect(input).toHaveValue("https://example.com/pasted.mp4");
    expect(input).toHaveFocus();
  });

  it("leaves the field unchanged and toasts when clipboard access is denied", async () => {
    const user = userEvent.setup();
    const readText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { readText },
    });

    render(
      <ToastProvider>
        <QuickDownloadCard onAnalyze={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Paste" }));

    expect(screen.getByText("Clipboard permission denied")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Media URL" })).toHaveValue("");
  });
});

describe("RecentList", () => {
  it("opens a recent row", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(
      <ToastProvider>
        <RecentList items={[RECENT]} onOpen={onOpen} onReveal={vi.fn()} onViewHistory={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(screen.getByText("Recent one.mp4"));

    expect(onOpen).toHaveBeenCalledWith(RECENT);
  });

  it("reveals a file from the row menu", async () => {
    const user = userEvent.setup();
    const onReveal = vi.fn();
    render(
      <ToastProvider>
        <RecentList items={[RECENT]} onOpen={vi.fn()} onReveal={onReveal} onViewHistory={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "More actions for Recent one.mp4" }));
    await user.click(screen.getByRole("menuitem", { name: "Open containing folder" }));

    expect(onReveal).toHaveBeenCalledWith(RECENT);
  });

  it("disables missing rows and labels them", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const missing: LibraryItem = { ...RECENT, id: "missing", title: "Gone.mp4", missing: true };
    render(
      <ToastProvider>
        <RecentList items={[missing]} onOpen={onOpen} onReveal={vi.fn()} onViewHistory={vi.fn()} />
      </ToastProvider>,
    );

    expect(screen.getByText("Missing on disk")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "More actions for Gone.mp4" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByText("Gone.mp4"));
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe("OverviewPage states", () => {
  const error: AppError = {
    code: "E_INTERNAL",
    message: "The local database could not be read.",
    retryable: true,
  };

  it("shows a retry affordance when bootstrap fails without data", async () => {
    const user = userEvent.setup();
    const refresh = vi.fn();
    renderWithState({ data: null, loading: false, error, refresh });

    expect(screen.getByText("Local workspace unavailable")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(refresh).toHaveBeenCalledOnce();
  });

  it("shows em dashes while bootstrap is loading", () => {
    renderWithState({ data: null, loading: true, error: null, refresh: vi.fn() });

    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.getByRole("status", { name: "Loading recent downloads" })).toBeInTheDocument();
  });

  it("renders the live view when bootstrap succeeds", () => {
    renderWithState({
      data: createFixtureOverview("normal"),
      loading: false,
      error: null,
      refresh: vi.fn(),
    });

    expect(screen.getByText("Recent downloads")).toBeInTheDocument();
  });
});
