import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Skeleton } from "./Skeleton";

describe("Skeleton", () => {
  it("is decorative by default", () => {
    const { container } = render(<Skeleton className="h-4 w-40" />);

    const block = container.firstElementChild;
    expect(block).toHaveClass("animate-pulse", "bg-elevated", "h-4", "w-40");
    expect(block).toHaveAttribute("aria-hidden", "true");
  });

  it("announces loading when labelled", () => {
    render(<Skeleton className="h-33 w-full" label="Loading the library" />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("Loading the library")).toHaveClass("sr-only");
  });
});
