import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";

function ControlledSwitch({ initial = false }: { readonly initial?: boolean }) {
  const [checked, setChecked] = useState(initial);
  return <Switch aria-label="Setting" checked={checked} onChange={setChecked} />;
}

describe("Switch", () => {
  it("exposes switch semantics and the 36×20 geometry", () => {
    render(<Switch aria-label="Setting" checked={false} />);

    const control = screen.getByRole("switch", { name: "Setting" });
    expect(control).toHaveAttribute("aria-checked", "false");
    expect(control).toHaveClass("h-5", "w-9", "rounded-full", "bg-border");
  });

  it("uses Primary when on and Border when off", () => {
    const { rerender } = render(<Switch aria-label="Setting" checked />);
    expect(screen.getByRole("switch")).toHaveClass("bg-primary");

    rerender(<Switch aria-label="Setting" checked={false} />);
    expect(screen.getByRole("switch")).toHaveClass("bg-border");
  });

  it("reports the next value and updates when driven", async () => {
    const onChange = vi.fn();
    render(<Switch aria-label="Setting" checked={false} onChange={onChange} />);

    await userEvent.click(screen.getByRole("switch"));

    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("toggles end to end in a controlled wrapper", async () => {
    render(<ControlledSwitch />);

    const control = screen.getByRole("switch");
    await userEvent.click(control);
    expect(control).toHaveAttribute("aria-checked", "true");

    await userEvent.click(control);
    expect(control).toHaveAttribute("aria-checked", "false");
  });

  it("cannot be toggled when disabled", async () => {
    const onChange = vi.fn();
    render(<Switch aria-label="Setting" checked={false} disabled onChange={onChange} />);

    await userEvent.click(screen.getByRole("switch"));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("switch")).toBeDisabled();
  });
});
