import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "@/App";

describe("AppShell", () => {
  it("renders the three fixed shell regions", () => {
    render(<App />);

    expect(screen.getByRole("complementary", { name: "Sidebar" })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("keeps the sidebar order the design specifies", () => {
    render(<App />);

    expect(
      within(screen.getByRole("navigation", { name: "Primary" }))
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Overview", "New Download", "Download Queue", "Download History", "Media Library"]);

    expect(
      within(screen.getByRole("navigation", { name: "Secondary" }))
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Settings", "Account"]);
  });

  it("routes to a screen and updates the header title", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("link", { name: "Media Library" }));

    expect(screen.getByRole("heading", { level: 1, name: "Media Library" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Media Library" })).toBeInTheDocument();
  });

  it("falls back to the Overview for unknown routes", () => {
    window.location.hash = "#/does-not-exist";
    render(<App />);

    expect(screen.getByRole("heading", { level: 1, name: "Overview" })).toBeInTheDocument();
  });
});
