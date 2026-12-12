import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MediaRow } from "./MediaRow";

describe("MediaRow", () => {
  it("renders the title, subtitle and thumbnail slot", () => {
    render(
      <MediaRow
        subtitle="~/Downloads/VYDEXIO"
        thumbnail={<span data-testid="thumb" />}
        title="Alpine escape — Official film.mp4"
      />,
    );

    expect(screen.getByText("Alpine escape — Official film.mp4")).toBeInTheDocument();
    expect(screen.getByText("~/Downloads/VYDEXIO")).toBeInTheDocument();
    expect(screen.getByTestId("thumb")).toBeInTheDocument();
  });

  it("uses 44px rows when compact and 80px rows when comfortable", () => {
    const { rerender } = render(<MediaRow title="Recent" />);
    expect(screen.getByText("Recent")).toHaveClass("truncate");
    expect(screen.getByText("Recent").parentElement?.parentElement).toHaveClass("min-h-20");

    rerender(<MediaRow size="compact" title="Recent" />);
    expect(screen.getByText("Recent").parentElement?.parentElement).toHaveClass("h-11");
  });

  it("activates on click, Enter and Space", async () => {
    const onActivate = vi.fn();
    render(<MediaRow onActivate={onActivate} title="Alpine escape" />);

    const row = screen.getByText("Alpine escape").parentElement?.parentElement;
    expect(row).toHaveAttribute("tabindex", "0");

    await userEvent.click(row as HTMLElement);
    expect(onActivate).toHaveBeenCalledTimes(1);

    (row as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(onActivate).toHaveBeenCalledTimes(2);

    await userEvent.keyboard(" ");
    expect(onActivate).toHaveBeenCalledTimes(3);
  });

  it("does not activate when the actions slot is used", async () => {
    const onActivate = vi.fn();
    render(
      <MediaRow
        actions={<button type="button">Menu</button>}
        onActivate={onActivate}
        title="Alpine escape"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Menu" }));

    expect(onActivate).not.toHaveBeenCalled();
  });

  it("leaves non-activatable rows out of the tab order", () => {
    render(<MediaRow title="Read only" />);

    expect(screen.getByText("Read only").parentElement?.parentElement).not.toHaveAttribute(
      "tabindex",
    );
  });
});
