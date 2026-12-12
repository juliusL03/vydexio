import { createContext } from "react";

/**
 * Lets `MediaRow` mirror the column widths of the surrounding `Table` without
 * duplicating Tailwind classes at every call site. `Table` provides one class
 * name per column (the same string it puts on the header cell); `MediaRow`
 * applies them in order. `actionsClassName` is the width of the trailing menu
 * column, which has no header label.
 */
export type TableContextValue = {
  readonly columns: readonly (string | undefined)[];
  readonly actionsClassName: string;
};

export const TableContext = createContext<TableContextValue | null>(null);
