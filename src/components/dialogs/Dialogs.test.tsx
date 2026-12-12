import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  ChangeDownloadFolderDialog,
  DownloadCompletedDialog,
  DownloadFailedDialog,
  SourceRestrictionDialog,
  UnsupportedLinkDialog,
  UpdateAvailableDialog,
} from "./Dialogs";

const CASES = [
  {
    name: "ChangeDownloadFolderDialog",
    component: ChangeDownloadFolderDialog,
    title: "Choose a download folder",
    actions: ["Cancel", "Save folder"],
  },
  {
    name: "UnsupportedLinkDialog",
    component: UnsupportedLinkDialog,
    title: "This link isn’t supported",
    actions: ["Close", "Try another link"],
  },
  {
    name: "DownloadCompletedDialog",
    component: DownloadCompletedDialog,
    title: "Your media is ready",
    actions: ["Open folder", "Open file"],
  },
  {
    name: "DownloadFailedDialog",
    component: DownloadFailedDialog,
    title: "Download interrupted",
    actions: ["Dismiss", "Retry download"],
  },
  {
    name: "UpdateAvailableDialog",
    component: UpdateAvailableDialog,
    title: "A fresh version is ready",
    actions: ["Later", "View update"],
  },
  {
    name: "SourceRestrictionDialog",
    component: SourceRestrictionDialog,
    title: "Respect the source",
    actions: ["Close", "Use another link"],
  },
] as const;

describe("Dialogs", () => {
  for (const { name, component: Component, title, actions } of CASES) {
    it(`${name} renders its designed title and actions`, () => {
      const { unmount } = render(<Component onClose={vi.fn()} open />);

      expect(screen.getByRole("dialog", { name: title })).toBeInTheDocument();
      for (const action of actions) {
        expect(screen.getByRole("button", { name: action })).toBeInTheDocument();
      }

      unmount();
    });
  }

  it("shows the selected folder and reports it on save", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    render(
      <ChangeDownloadFolderDialog
        folder="~/Movies/VYDEXIO"
        onClose={onClose}
        onSave={onSave}
        open
      />,
    );

    expect(screen.getByText("~/Movies/VYDEXIO")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save folder" }));

    expect(onSave).toHaveBeenCalledWith("~/Movies/VYDEXIO");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls the retry callback from the failed dialog", async () => {
    const onRetry = vi.fn();
    render(<DownloadFailedDialog onClose={vi.fn()} onRetry={onRetry} open />);

    await userEvent.click(screen.getByRole("button", { name: "Retry download" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
