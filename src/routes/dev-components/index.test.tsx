import { render, screen } from "@testing-library/react";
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
});
