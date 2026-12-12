import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/icon/Icon";
import { TableContext, type TableContextValue } from "@/components/ui/table/table-context";

export type TableSortDirection = "asc" | "desc";

export type TableSort = {
  readonly key: string;
  readonly direction: TableSortDirection;
};

export type TableColumn = {
  readonly key: string;
  readonly header: ReactNode;
  /** Width utility shared with `MediaRow` cells, e.g. `w-22`, `w-36`. */
  readonly className?: string;
  readonly sortable?: boolean;
  readonly align?: "start" | "end";
};

type TableProps = {
  /** Accessible name for the grid, announced once. */
  readonly label: string;
  readonly columns: readonly TableColumn[];
  /** `MediaRow` elements; each receives the column widths through context. */
  readonly children: ReactNode;
  readonly sort?: TableSort | undefined;
  readonly onSortChange?: ((sort: TableSort) => void) | undefined;
  /** Cursor-paging footer slot — "Showing 50 of 214" + Load more. */
  readonly footer?: ReactNode;
  /** Trailing menu column width, matching the rows. Defaults to `w-10`. */
  readonly actionsClassName?: string;
  readonly className?: string;
};

/**
 * History table chrome from `3:3015`: 40px sticky header of 11px overline
 * labels, 1px `Border` separators and an optional cursor-paging footer. Uses
 * ARIA table semantics (the acceptance criteria allow `table`/`th` or the
 * equivalent grid roles) so any row primitive can supply the body.
 *
 * Sorting is presentational: the caller owns the data order and receives the
 * next key + direction. Sortable column headers expose `aria-sort`.
 */
export function Table({
  label,
  columns,
  children,
  sort,
  onSortChange,
  footer,
  actionsClassName = "w-10",
  className,
}: TableProps) {
  const context: TableContextValue = {
    columns: columns.map((column) => column.className),
    actionsClassName,
  };

  return (
    <div
      aria-label={label}
      className={cx(
        "flex flex-col overflow-clip rounded-lg border border-border bg-surface",
        className,
      )}
      role="table"
    >
      <div
        className="sticky top-0 z-10 flex h-10 shrink-0 items-center gap-4 border-b border-border bg-surface px-[21px]"
        role="row"
      >
        {columns.map((column) => {
          const active = sort?.key === column.key;
          const direction = active ? sort?.direction : undefined;
          const ariaSort = column.sortable
            ? direction === "asc"
              ? "ascending"
              : direction === "desc"
                ? "descending"
                : "none"
            : undefined;

          return (
            <div
              aria-sort={ariaSort}
              className={cx(
                "flex items-center",
                column.align === "end" ? "justify-end" : "justify-start",
                column.className,
              )}
              key={column.key}
              role="columnheader"
            >
              {column.sortable && onSortChange ? (
                <button
                  className="flex items-center gap-1 text-overline font-medium tracking-wide text-text-secondary uppercase transition-colors hover:text-text"
                  onClick={() => {
                    onSortChange({
                      key: column.key,
                      direction: direction === "desc" ? "asc" : "desc",
                    });
                  }}
                  type="button"
                >
                  {column.header}
                  {direction && (
                    <Icon
                      className={direction === "asc" ? "-rotate-90" : "rotate-90"}
                      name="chevron"
                      size={16}
                    />
                  )}
                </button>
              ) : (
                <span className="text-overline font-medium tracking-wide text-text-secondary uppercase">
                  {column.header}
                </span>
              )}
            </div>
          );
        })}
        <span aria-hidden="true" className={actionsClassName} />
      </div>

      <div role="rowgroup">
        <TableContext.Provider value={context}>{children}</TableContext.Provider>
      </div>

      {footer && (
        <div className="border-t border-border px-[21px] py-3 text-caption text-text-secondary">
          {footer}
        </div>
      )}
    </div>
  );
}
