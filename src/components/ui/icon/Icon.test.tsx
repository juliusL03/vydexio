import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Icon, type IconName } from "./Icon";

const names: readonly IconName[] = [
  "arrow",
  "bell",
  "check",
  "chevron",
  "copy",
  "download",
  "file",
  "folder",
  "grid",
  "history",
  "home",
  "library",
  "link",
  "list",
  "menu-more",
  "music",
  "pause",
  "play",
  "plus",
  "refresh",
  "search",
  "settings",
  "shield",
  "sun",
  "trash",
  "user",
  "warning",
  "x",
];

describe("Icon", () => {
  it("ships every outline icon exported from the design system", () => {
    const { container } = render(
      <>
        {names.map((name) => (
          <Icon key={name} name={name} />
        ))}
      </>,
    );

    expect(container.querySelectorAll("svg")).toHaveLength(names.length);
  });

  it("drives the stroke from currentColor instead of the Figma hex", () => {
    const { container } = render(<Icon name="play" />);
    const markup = container.innerHTML;

    expect(markup).toContain('stroke="currentColor"');
    expect(markup).not.toContain("#9DA5B5");
    expect(markup).not.toContain("style=");
  });

  it("is decorative by default and labelled on request", () => {
    const { rerender } = render(<Icon name="download" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();

    rerender(<Icon label="Downloading" name="download" />);
    expect(screen.getByRole("img", { name: "Downloading" })).toBeInTheDocument();
  });

  it("maps the measured size steps", () => {
    const { container, rerender } = render(<Icon name="home" size={16} />);
    expect(container.firstElementChild).toHaveClass("size-4");

    rerender(<Icon name="home" size={18} />);
    expect(container.firstElementChild).toHaveClass("size-[18px]");

    rerender(<Icon name="home" size={20} />);
    expect(container.firstElementChild).toHaveClass("size-5");

    rerender(<Icon name="home" />);
    expect(container.firstElementChild).toHaveClass("size-6");

    rerender(<Icon name="home" size={32} />);
    expect(container.firstElementChild).toHaveClass("size-8");

    rerender(<Icon name="home" size={40} />);
    expect(container.firstElementChild).toHaveClass("size-10");
  });
});
