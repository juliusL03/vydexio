import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EmptyState } from "./EmptyState";

describe("EmptyState", () => {
  it("renders the measured panel, icon, title and description", () => {
    const { container } = render(
      <EmptyState
        description="Completed downloads will appear here, ready to find again."
        icon="history"
        title="No downloads yet"
      />,
    );

    const heading = screen.getByRole("heading", { level: 2, name: "No downloads yet" });
    expect(heading).toHaveClass("text-empty-title", "font-semibold");
    expect(heading.parentElement).toHaveClass("bg-surface", "border-border", "rounded-lg", "py-36");
    expect(container.querySelector("svg")).not.toBeNull();
  });

  it("renders the optional action and calls it", async () => {
    const onAction = vi.fn();
    render(
      <EmptyState
        actionLabel="Start a download"
        description="Nothing yet."
        icon="history"
        onAction={onAction}
        title="No downloads yet"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Start a download" }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("omits the action when no label is given", () => {
    render(<EmptyState description="Nothing yet." icon="library" title="Empty" />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("uses the measured inline variant for Overview recents", () => {
    render(
      <EmptyState
        actionLabel="New Download"
        description="Paste a supported media URL above."
        icon="download"
        title="Your first download starts here."
        variant="inline"
      />,
    );

    const heading = screen.getByRole("heading", {
      level: 2,
      name: "Your first download starts here.",
    });
    expect(heading).toHaveClass("text-h3", "font-semibold");
    expect(heading.parentElement).toHaveClass("py-12", "rounded-lg", "border-border");
    expect(screen.getByRole("button", { name: "New Download" })).toHaveClass("w-40");
  });
});
