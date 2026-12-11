import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Tooltip } from "./Tooltip";

describe("Tooltip", () => {
  it("links the trigger to the tooltip text", () => {
    render(
      <Tooltip label="Purchasing is not available yet">
        <button type="button">Upgrade</button>
      </Tooltip>,
    );

    const trigger = screen.getByRole("button", { name: "Upgrade" });
    const tooltip = screen.getByRole("tooltip");

    expect(tooltip).toHaveTextContent("Purchasing is not available yet");
    expect(trigger.getAttribute("aria-describedby")).toBe(tooltip.id);
  });

  it("can sit below the trigger", () => {
    render(
      <Tooltip label="Details" side="bottom">
        <button type="button">Info</button>
      </Tooltip>,
    );

    expect(screen.getByRole("tooltip")).toHaveClass("top-full", "mt-2");
  });

  it("keeps the trigger's own accessible name", () => {
    render(
      <Tooltip label="Explains why">
        <button type="button">Delete</button>
      </Tooltip>,
    );

    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });
});
