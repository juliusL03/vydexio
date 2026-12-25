import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "@/App";
import { AppShell } from "@/components/shell/AppShell";
import { WindowControls } from "@/components/shell/WindowControls";

describe("AppShell", () => {
  it("renders the three fixed shell regions", () => {
    render(<App />);

    expect(screen.getByRole("complementary", { name: "Sidebar" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("keeps the nav order and labels", () => {
    render(<App />);

    expect(
      within(screen.getByRole("navigation", { name: "Primary" }))
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-label")),
    ).toEqual([
      "Browser",
      "Overview",
      "New Download",
      "Download Queue",
      "History",
      "Media Library",
      "Playlists",
    ]);

    expect(
      within(screen.getByRole("navigation", { name: "Secondary" }))
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-label")),
    ).toEqual(["Settings", "Account & License"]);
  });

  it("shows the header status and the persistent local status bar", () => {
    render(<App />);

    expect(screen.getByText("2 downloads active")).toBeInTheDocument();
    expect(screen.getByText("LOCAL WORKSPACE")).toBeInTheDocument();
    expect(screen.getByText("Engine ready • Direct media supported")).toBeInTheDocument();
  });

  it("routes to a screen and updates the header title", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("link", { name: "Media Library" }));

    expect(screen.getByRole("heading", { level: 1, name: "Media Library" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Media Library" })).toBeInTheDocument();
  });

  it("moves one tab stop through the nav with arrow keys and activates with Space", async () => {
    const user = userEvent.setup();
    render(<App />);

    const overview = screen.getByRole("link", { name: "Overview" });
    const newDownload = screen.getByRole("link", { name: "New Download" });

    overview.focus();
    expect(overview).toHaveAttribute("tabindex", "0");
    expect(newDownload).toHaveAttribute("tabindex", "-1");

    await user.keyboard("{ArrowDown}");

    expect(newDownload).toHaveFocus();
    expect(newDownload).toHaveAttribute("tabindex", "0");
    expect(overview).toHaveAttribute("tabindex", "-1");

    await user.keyboard(" ");

    expect(screen.getByRole("heading", { level: 1, name: "New Download" })).toBeInTheDocument();
  });

  it("falls back to the Overview for unknown routes", () => {
    window.location.hash = "#/does-not-exist";
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
  });

  it("matches the shell snapshot", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <AppShell platform="windows">
          <p>Route content</p>
        </AppShell>
      </MemoryRouter>,
    );

    expect(container).toMatchSnapshot();
  });
});

describe("WindowControls", () => {
  it("draws the caption cluster on Windows", () => {
    render(<WindowControls platform="windows" />);

    expect(screen.getByRole("group", { name: "Window controls" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Minimize" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Maximize" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });

  it("leaves macOS window controls to the native traffic lights", () => {
    render(<WindowControls platform="macos" />);

    expect(screen.queryByRole("group", { name: "Window controls" })).not.toBeInTheDocument();
  });
});
