import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DateSortMenu, FileActionsMenu, QueueActionsMenu } from "@/components/menus/Menus";
import { Menu, MenuItem } from "./Menu";

function Harness({ onSelect = () => {} }: { readonly onSelect?: () => void }) {
  return (
    <Menu label="Actions" trigger={<button type="button">More</button>}>
      <MenuItem onSelect={onSelect}>Open file</MenuItem>
      <MenuItem>Delete file</MenuItem>
    </Menu>
  );
}

describe("Menu", () => {
  it("opens from the trigger, marks it expanded and focuses the first item", async () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "More" });

    await userEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu", { name: "Actions" })).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem")[0]).toHaveFocus();
  });

  it("moves with the keyboard and closes on Escape, restoring the trigger", async () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "More" });

    await userEvent.click(trigger);
    const items = screen.getAllByRole("menuitem");

    await userEvent.keyboard("{ArrowDown}");
    expect(items[1]).toHaveFocus();

    await userEvent.keyboard("{Home}");
    expect(items[0]).toHaveFocus();

    await userEvent.keyboard("{End}");
    expect(items[1]).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("selects an item, calls back and closes", async () => {
    const onSelect = vi.fn();
    render(<Harness onSelect={onSelect} />);

    await userEvent.click(screen.getByRole("button", { name: "More" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Open file" }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on an outside pointer press", async () => {
    render(<Harness />);

    await userEvent.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await userEvent.click(document.body);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("Composed menus", () => {
  it("renders the five file actions with one danger item", async () => {
    render(<FileActionsMenu trigger={<button type="button">File actions</button>} />);

    await userEvent.click(screen.getByRole("button", { name: "File actions" }));

    expect(screen.getAllByRole("menuitem")).toHaveLength(5);
    expect(screen.getByRole("menuitem", { name: "Delete local file…" })).toHaveClass("text-danger");
  });

  it("renders the seven date and sort options", async () => {
    const onSelect = vi.fn();
    render(
      <DateSortMenu onSelect={onSelect} trigger={<button type="button">Date & sort</button>} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Date & sort" }));
    expect(screen.getAllByRole("menuitem")).toHaveLength(7);

    await userEvent.click(screen.getByRole("menuitem", { name: "Last 30 days" }));
    expect(onSelect).toHaveBeenCalledWith("30d");
  });

  it("renders the five queue actions", async () => {
    render(<QueueActionsMenu trigger={<button type="button">Queue actions</button>} />);

    await userEvent.click(screen.getByRole("button", { name: "Queue actions" }));

    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Pause",
      "Resume",
      "Cancel download",
      "Retry",
      "Remove from queue",
    ]);
  });
});
