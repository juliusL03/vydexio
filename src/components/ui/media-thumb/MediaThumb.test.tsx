import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MediaThumb } from "./MediaThumb";

describe("MediaThumb", () => {
  it("renders a labelled image with object-cover when a source exists", () => {
    const { container } = render(<MediaThumb label="Alpine escape" src="file:///tmp/alpine.jpg" />);

    expect(screen.getByRole("img", { name: "Alpine escape" })).toBeInTheDocument();
    const image = container.querySelector("img");
    expect(image).toHaveAttribute("src", "file:///tmp/alpine.jpg");
    expect(image).toHaveClass("size-full", "object-cover");
  });

  it("falls back to the kind glyph when there is no artwork", () => {
    const { container } = render(<MediaThumb kind="audio" label="Designing with sound" />);

    expect(screen.getByRole("img", { name: "Designing with sound" })).toBeInTheDocument();
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.querySelector("img")).toBeNull();
  });

  it("marks a missing file with the warning overlay", () => {
    const { container } = render(
      <MediaThumb label="Alpine escape" missing src="file:///tmp/alpine.jpg" />,
    );

    expect(screen.getByRole("img", { name: "Alpine escape (missing)" })).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeNull();
    expect(container.querySelectorAll("svg")).toHaveLength(1);
  });

  it("shows the optional duration chip", () => {
    render(<MediaThumb duration="04:12" label="Alpine escape" />);

    expect(screen.getByText("04:12")).toBeInTheDocument();
  });

  it("applies the requested ratio", () => {
    const { rerender } = render(<MediaThumb ratio="video" />);
    expect(document.querySelector(".aspect-video")).not.toBeNull();

    rerender(<MediaThumb ratio="square" />);
    expect(document.querySelector(".aspect-square")).not.toBeNull();

    rerender(<MediaThumb ratio="fill" />);
    expect(document.querySelector(".size-full")).not.toBeNull();
  });
});
