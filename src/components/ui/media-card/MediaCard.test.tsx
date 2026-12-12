import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MediaCard } from "./MediaCard";

function card(overrides: Partial<Parameters<typeof MediaCard>[0]> = {}) {
  return (
    <MediaCard
      actions={<button type="button">File actions</button>}
      date="Today, 10:42"
      meta="MP4 · 1080p · 248 MB"
      thumbnail={<span data-testid="thumb" />}
      title="Alpine escape.mp4"
      {...overrides}
    />
  );
}

describe("MediaCard", () => {
  it("renders the designed title, meta, date and status lines", () => {
    render(card());

    expect(screen.getByRole("heading", { name: "Alpine escape.mp4" })).toBeInTheDocument();
    expect(screen.getByText("MP4 · 1080p · 248 MB")).toBeInTheDocument();
    expect(screen.getByText("Today, 10:42")).toBeInTheDocument();
    expect(screen.getByText("Local file")).toHaveClass("text-success");
  });

  it("puts the thumbnail inside an open button when onOpen is provided", async () => {
    const onOpen = vi.fn();
    render(card({ onOpen }));

    await userEvent.click(screen.getByRole("button", { name: "Open Alpine escape.mp4" }));

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("thumb")).toBeInTheDocument();
  });

  it("does not add an open button without onOpen", () => {
    render(card());

    expect(screen.queryByRole("button", { name: /open alpine/i })).not.toBeInTheDocument();
  });

  it("reveals the actions on hover and focus", () => {
    render(card());

    expect(screen.getByRole("button", { name: "File actions" }).parentElement).toHaveClass(
      "opacity-0",
      "group-hover:opacity-100",
      "group-focus-within:opacity-100",
    );
  });

  it("switches the status marker to the error tone for missing files", () => {
    render(card({ status: "Missing on disk", statusTone: "error" }));

    expect(screen.getByText("Missing on disk")).toHaveClass("text-error");
  });
});
