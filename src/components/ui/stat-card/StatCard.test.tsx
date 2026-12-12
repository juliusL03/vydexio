import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatCard } from "./StatCard";

describe("StatCard", () => {
  it("renders the label, value, caption and icon", () => {
    const { container } = render(
      <StatCard
        caption="18.4 GB saved to your device"
        icon="download"
        label="Total Downloads"
        value={128}
      />,
    );

    expect(screen.getByText("Total Downloads")).toBeInTheDocument();
    expect(screen.getByText("128")).toHaveClass("tabular-nums", "text-h1");
    expect(screen.getByText("18.4 GB saved to your device")).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("uses the tone for the value and icon", () => {
    render(<StatCard icon="check" label="Completed Downloads" tone="success" value={124} />);

    expect(screen.getByText("124")).toHaveClass("text-success");
  });

  it("keeps the designed padding and surface", () => {
    const { container } = render(<StatCard icon="refresh" label="Active Downloads" value={2} />);

    expect(container.firstElementChild).toHaveClass(
      "rounded-lg",
      "border",
      "border-border",
      "bg-surface",
      "p-6",
    );
  });
});
