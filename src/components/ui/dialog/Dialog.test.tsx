import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmCancelDownloadDialog, ConfirmDeleteFileDialog } from "@/components/dialogs/Dialogs";
import { Dialog } from "./Dialog";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Open dialog
      </button>
      <Dialog
        actions={<button type="button">Confirm</button>}
        description="A clear message with a safe next step."
        onClose={() => {
          setOpen(false);
        }}
        open={open}
        title="Dialog title"
      />
    </>
  );
}

describe("Dialog", () => {
  it("renders a labelled modal and locks body scroll", () => {
    render(
      <Dialog
        actions={<button type="button">OK</button>}
        description="Body copy"
        onClose={vi.fn()}
        open
        title="Title"
      />,
    );

    const dialog = screen.getByRole("dialog", { name: "Title" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription("Body copy");
    expect(document.body).toHaveClass("vy-modal-open");
  });

  it("closes on Escape and restores focus to the opener", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "Open dialog" });

    await userEvent.click(opener);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(document.body).not.toHaveClass("vy-modal-open");
  });

  it("closes from the close button and the scrim", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Dialog onClose={onClose} open title="Title" />);

    await userEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("dialog").parentElement as HTMLElement);
    expect(onClose).toHaveBeenCalledTimes(2);

    rerender(<Dialog onClose={onClose} open={false} title="Title" />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("wraps Tab and Shift+Tab inside the dialog", async () => {
    render(
      <Dialog
        actions={<button type="button">Confirm</button>}
        onClose={vi.fn()}
        open
        title="Title"
      />,
    );

    const close = screen.getByRole("button", { name: "Close dialog" });
    const confirm = screen.getByRole("button", { name: "Confirm" });

    close.focus();
    await userEvent.tab({ shift: true });
    expect(confirm).toHaveFocus();

    await userEvent.tab();
    expect(close).toHaveFocus();
  });

  it("focuses the safe action in a destructive dialog, never the danger action", () => {
    render(<ConfirmCancelDownloadDialog onClose={vi.fn()} open />);

    expect(screen.getByRole("button", { name: "Keep downloading" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Cancel download" })).not.toHaveFocus();
  });

  it("calls the destructive callback before closing", async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(<ConfirmDeleteFileDialog onClose={onClose} onConfirm={onConfirm} open />);

    await userEvent.click(screen.getByRole("button", { name: "Delete file" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
