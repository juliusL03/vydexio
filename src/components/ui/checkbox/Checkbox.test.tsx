import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Checkbox } from "./Checkbox";

describe("Checkbox", () => {
  it("is a native checkbox associated with its label", async () => {
    render(<Checkbox label="Keep temp files" />);

    const box = screen.getByRole("checkbox", { name: "Keep temp files" });
    expect(box).not.toBeChecked();

    await userEvent.click(screen.getByText("Keep temp files"));
    expect(box).toBeChecked();
  });

  it("shows the check icon only when checked", async () => {
    const { container } = render(<Checkbox label="Checked" defaultChecked />);
    const icon = container.querySelector("svg");

    expect(icon).not.toBeNull();
    expect(icon?.parentElement).toHaveClass("peer-checked:opacity-100");

    await userEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("renders an optional description", () => {
    render(<Checkbox description="Needs the engine" label="Auto-convert" />);

    expect(screen.getByText("Needs the engine")).toBeInTheDocument();
  });

  it("cannot be toggled when disabled", async () => {
    render(<Checkbox disabled label="Unavailable" />);

    const box = screen.getByRole("checkbox");
    expect(box).toBeDisabled();
    await userEvent.click(box);
    expect(box).not.toBeChecked();
  });
});
