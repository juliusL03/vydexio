import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "./ProgressBar";

describe("ProgressBar", () => {
  it("exposes the value as a labelled progressbar", () => {
    render(<ProgressBar label="Active download" value={64} />);

    const bar = screen.getByRole("progressbar", { name: "Active download" });
    expect(bar).toHaveAttribute("value", "64");
    expect(bar).toHaveAttribute("max", "100");
    expect(bar).toHaveAttribute("data-state", "active");
  });

  it("clamps out-of-range and non-finite values", () => {
    const { rerender } = render(<ProgressBar label="Bar" value={140} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "100");

    rerender(<ProgressBar label="Bar" value={-10} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0");

    rerender(<ProgressBar label="Bar" value={Number.NaN} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0");
  });

  it("fills the bar and switches to Success when completed", () => {
    render(<ProgressBar label="Finished" state="completed" value={12} />);

    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("value", "100");
    expect(bar).toHaveAttribute("data-state", "completed");
  });

  it("marks paused fills with the paused state", () => {
    render(<ProgressBar label="Paused" state="paused" value={38} />);

    expect(screen.getByRole("progressbar")).toHaveAttribute("data-state", "paused");
  });
});
