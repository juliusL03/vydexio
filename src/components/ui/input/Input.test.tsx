import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Input } from "./Input";

describe("Input", () => {
  it("renders a labelled text field with the designed height", () => {
    render(<Input aria-label="Media URL" placeholder="Paste a media URL here..." />);

    const input = screen.getByRole("textbox", { name: "Media URL" });
    expect(input).toHaveAttribute("placeholder", "Paste a media URL here...");
    expect(input.parentElement).toHaveClass("h-12", "rounded-md", "bg-background");
  });

  it("paints the border Primary when focused and Error when invalid", () => {
    const { rerender } = render(<Input aria-label="URL" />);
    expect(screen.getByRole("textbox").parentElement).toHaveClass("focus-within:border-primary");

    rerender(<Input aria-label="URL" error />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input.parentElement).toHaveClass("border-error");
  });

  it("accepts a leading icon and a trailing slot", () => {
    render(<Input aria-label="Search" leadingIcon="search" trailingSlot={<kbd>⌘K</kbd>} />);

    expect(screen.getByText("⌘K")).toBeInTheDocument();
    const svg = screen.getByRole("textbox").parentElement?.querySelector("svg");
    expect(svg).not.toBeNull();
  });

  it("forwards typing to the caller", async () => {
    const onChange = vi.fn();
    render(<Input aria-label="URL" onChange={onChange} />);

    await userEvent.type(screen.getByRole("textbox"), "https://");

    expect(onChange).toHaveBeenCalled();
  });

  it("disables the field and dims the frame", () => {
    render(<Input aria-label="Disabled" disabled />);

    expect(screen.getByRole("textbox")).toBeDisabled();
    expect(screen.getByRole("textbox").parentElement).toHaveClass("opacity-50");
  });
});
