import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Badge } from "./Badge";

describe("Badge", () => {
  it("renders the six designed statuses with their measured colours", () => {
    const cases = [
      ["downloading", "Downloading", "text-primary-hover"],
      ["completed", "Completed", "text-success"],
      ["paused", "Paused", "text-warning"],
      ["failed", "Failed", "text-error"],
      ["waiting", "Waiting", "text-text-secondary"],
      ["coming-soon", "Coming soon", "text-primary-hover"],
    ] as const;

    const { rerender } = render(<Badge status="downloading" />);

    for (const [status, label, color] of cases) {
      rerender(<Badge status={status} />);
      const badge = screen.getByText(label);
      expect(badge).toHaveClass(color, "text-caption", "font-medium", "bg-elevated");
    }
  });

  it("keeps the status colour when the label is overridden", () => {
    render(<Badge label="Queued" status="waiting" />);

    expect(screen.getByText("Queued")).toHaveClass("text-text-secondary");
  });

  it("only becomes a live region on request", () => {
    const { rerender } = render(<Badge status="downloading" />);
    expect(screen.getByText("Downloading")).not.toHaveAttribute("role");

    rerender(<Badge live status="downloading" />);
    expect(screen.getByRole("status")).toHaveTextContent("Downloading");
  });

  it("draws an optional status dot", () => {
    const { container } = render(<Badge dot status="completed" />);

    expect(container.querySelector(".rounded-full")).not.toBeNull();
  });
});
