import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Select } from "./Select";

const options = [
  { value: "original", label: "Original quality" },
  { value: "1080", label: "1080p" },
] as const;

describe("Select", () => {
  it("renders the options and the designed surface", () => {
    render(<Select aria-label="Quality" options={options} />);

    const control = screen.getByRole("combobox", { name: "Quality" });
    expect(control).toHaveClass("h-10", "bg-elevated", "appearance-none");
    expect(screen.getByRole("option", { name: "1080p" })).toBeInTheDocument();
    expect(control.parentElement?.querySelector("svg")).not.toBeNull();
  });

  it("reports the chosen value", async () => {
    const onChange = vi.fn();
    render(<Select aria-label="Quality" onChange={onChange} options={options} />);

    await userEvent.selectOptions(screen.getByRole("combobox"), "1080");

    expect(onChange).toHaveBeenCalled();
  });

  it("can be disabled", () => {
    render(<Select aria-label="Quality" disabled options={options} />);

    expect(screen.getByRole("combobox")).toBeDisabled();
  });
});
