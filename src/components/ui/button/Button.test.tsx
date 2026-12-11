import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("maps the three Figma variants to token classes", () => {
    const { rerender } = render(<Button>Primary</Button>);
    expect(screen.getByRole("button")).toHaveClass("bg-primary", "text-text");

    rerender(<Button variant="secondary">Secondary</Button>);
    expect(screen.getByRole("button")).toHaveClass("bg-elevated");

    rerender(<Button variant="danger">Danger</Button>);
    expect(screen.getByRole("button")).toHaveClass("bg-error", "text-background");
  });

  it("uses the designed 40px height and 13px label size", () => {
    render(<Button>Label</Button>);
    expect(screen.getByRole("button")).toHaveClass("h-10", "text-label", "font-semibold");
  });

  it("blocks interaction and announces busy while loading", () => {
    render(<Button loading>Saving</Button>);

    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });

  it("stays disabled when the caller disables it", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Disabled
      </Button>,
    );

    await userEvent.click(screen.getByRole("button"));

    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders both icon slots around the label", () => {
    const { container } = render(
      <Button iconLeft="download" iconRight="arrow">
        Download
      </Button>,
    );

    expect(container.querySelectorAll("svg")).toHaveLength(2);
    expect(screen.getByText("Download")).toBeInTheDocument();
  });
});
