import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "@/App";

describe("Component gallery", () => {
  it("is reachable in development and lists every primitive", () => {
    window.location.hash = "#/dev/components";
    render(<App />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Component gallery" }),
    ).toBeInTheDocument();

    for (const section of [
      "Palette",
      "Typography",
      "Icons",
      "Button",
      "Input",
      "Badge",
      "Switch",
      "Select",
      "Checkbox",
      "Tooltip",
      "ProgressBar",
      "MediaThumb",
      "MediaCard",
      "MediaRow",
      "Table",
      "StatCard",
      "ViewToggle",
      "Skeleton",
      "Dialog",
      "Toast",
      "Menus",
      "EmptyState",
    ]) {
      expect(screen.getByRole("heading", { level: 3, name: section })).toBeInTheDocument();
    }
  });

  it("shows all six badge statuses and all three progress states", () => {
    window.location.hash = "#/dev/components";
    render(<App />);

    for (const label of [
      "Downloading",
      "Completed",
      "Paused",
      "Failed",
      "Waiting",
      "Coming soon",
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }

    expect(screen.getAllByRole("progressbar")).toHaveLength(3);
  });

  it("sorts the history demo and switches the library view", async () => {
    window.location.hash = "#/dev/components";
    render(<App />);

    await userEvent.click(screen.getByRole("button", { name: "Size" }));
    expect(screen.getByRole("columnheader", { name: "Size" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    await userEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("opens a designed dialog from the gallery", async () => {
    window.location.hash = "#/dev/components";
    render(<App />);

    await userEvent.click(screen.getByRole("button", { name: "Cancel download" }));

    expect(screen.getByRole("dialog", { name: "Cancel this download?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Keep downloading" })).toHaveFocus();
  });
});
