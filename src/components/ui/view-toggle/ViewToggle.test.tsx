import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ViewToggle, type ViewMode } from "./ViewToggle";

describe("ViewToggle", () => {
  it("renders a labelled group with the grid option pressed", () => {
    render(<ViewToggle onChange={() => {}} value="grid" />);

    expect(screen.getByRole("group", { name: "View" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Grid view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("reports the next mode and updates in a controlled wrapper", async () => {
    const onChange = vi.fn();

    function Harness() {
      const [view, setView] = useState<ViewMode>("grid");
      return (
        <ViewToggle
          onChange={(mode) => {
            onChange(mode);
            setView(mode);
          }}
          value={view}
        />
      );
    }

    render(<Harness />);

    await userEvent.click(screen.getByRole("button", { name: "List view" }));

    expect(onChange).toHaveBeenCalledWith("list");
    expect(screen.getByRole("button", { name: "List view" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Grid view" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("uses the measured 40×40 squares", () => {
    render(<ViewToggle onChange={() => {}} value="list" />);

    expect(screen.getByRole("button", { name: "Grid view" })).toHaveClass("size-10", "rounded-md");
  });
});
