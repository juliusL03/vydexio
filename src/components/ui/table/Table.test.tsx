import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MediaRow } from "@/components/ui/media-row/MediaRow";
import { Table, type TableColumn, type TableSort } from "./Table";

const columns: readonly TableColumn[] = [
  { key: "name", header: "File name", className: "flex-1" },
  { key: "type", header: "Type", className: "w-22" },
  { key: "size", header: "Size", className: "w-22", sortable: true },
  { key: "downloaded", header: "Downloaded", className: "w-36", sortable: true },
  { key: "status", header: "Status", className: "w-28" },
];

function rows() {
  return (
    <>
      <MediaRow
        columns={[
          <span key="type">MP4 · 1080p</span>,
          <span key="size">248 MB</span>,
          <span key="downloaded">Today, 10:42</span>,
          <span key="status">Completed</span>,
        ]}
        subtitle="~/Downloads/VYDEXIO"
        title="Alpine escape — Official film.mp4"
      />
      <MediaRow
        columns={[
          <span key="type">MP3 · 320 kbps</span>,
          <span key="size">18.6 MB</span>,
          <span key="downloaded">Today, 09:18</span>,
          <span key="status">Completed</span>,
        ]}
        subtitle="~/Downloads/VYDEXIO"
        title="Designing with sound.mp3"
      />
    </>
  );
}

describe("Table", () => {
  it("renders an accessible table with sticky header cells", () => {
    render(
      <Table label="Download history" columns={columns}>
        {rows()}
      </Table>,
    );

    expect(screen.getByRole("table", { name: "Download history" })).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(5);
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getAllByRole("cell")).toHaveLength(10);
    expect(screen.getByRole("columnheader", { name: "File name" }).parentElement).toHaveClass(
      "sticky",
      "top-0",
      "h-10",
    );
  });

  it("passes the column widths down to the row cells", () => {
    render(
      <Table label="Download history" columns={columns}>
        {rows()}
      </Table>,
    );

    const cells = screen.getAllByRole("cell");
    expect(cells[1]).toHaveClass("w-22");
    expect(cells[2]).toHaveClass("w-22");
    expect(cells[3]).toHaveClass("w-36");
    expect(cells[4]).toHaveClass("w-28");
  });

  it("reports the next sort direction from a sortable header", async () => {
    const onSortChange = vi.fn();
    const initial: TableSort = { key: "downloaded", direction: "desc" };

    render(
      <Table columns={columns} label="Download history" onSortChange={onSortChange} sort={initial}>
        {rows()}
      </Table>,
    );

    expect(screen.getByRole("columnheader", { name: "Downloaded" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    expect(screen.getByRole("columnheader", { name: "Size" })).toHaveAttribute("aria-sort", "none");

    await userEvent.click(screen.getByRole("button", { name: "Downloaded" }));
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "downloaded", direction: "asc" });

    await userEvent.click(screen.getByRole("button", { name: "Size" }));
    expect(onSortChange).toHaveBeenLastCalledWith({ key: "size", direction: "desc" });
  });

  it("renders the cursor-paging footer slot", () => {
    render(
      <Table
        columns={columns}
        footer={<span>Showing 50 of 214 downloads</span>}
        label="Download history"
      >
        {rows()}
      </Table>,
    );

    expect(screen.getByText("Showing 50 of 214 downloads")).toBeInTheDocument();
  });
});
