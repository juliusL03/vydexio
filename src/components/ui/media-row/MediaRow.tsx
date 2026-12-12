import { useContext, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { TableContext } from "@/components/ui/table/table-context";

type MediaRowProps = {
  /** Usually a `MediaThumb`; sized by the caller (64×44 in the History table). */
  readonly thumbnail?: ReactNode;
  readonly title: ReactNode;
  readonly subtitle?: ReactNode;
  /**
   * Data columns after the flexible title column. Inside a `Table` the nodes
   * inherit the header widths in order — see `table-context.ts`.
   */
  readonly columns?: readonly ReactNode[];
  readonly actions?: ReactNode;
  /** 44px rows for Recent activity (`3:1286`), 80px for the History table (`3:9297`). */
  readonly size?: "compact" | "comfortable";
  readonly onActivate?: (() => void) | undefined;
  readonly className?: string;
};

/**
 * Slot-driven media row shared by History (`3:9297`), Library list (`3:9223`),
 * and Overview recent items (`3:1286`). 16px gap, 13px/500 title, 11px
 * `Secondary` subtitle. When rendered inside `Table` it adopts ARIA row/cell
 * roles and the surrounding column widths; standalone it is a plain list row.
 */
export function MediaRow({
  thumbnail,
  title,
  subtitle,
  columns,
  actions,
  size = "comfortable",
  onActivate,
  className,
}: MediaRowProps) {
  const table = useContext(TableContext);
  const cellRole = table ? "cell" : undefined;
  const interactive = Boolean(onActivate);

  return (
    <div
      className={cx(
        "flex items-center gap-4",
        table && "border-t border-border",
        size === "compact" ? "h-11" : "min-h-20",
        interactive && "cursor-pointer",
        className,
      )}
      onClick={onActivate}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        if (!onActivate || event.target !== event.currentTarget) {
          return;
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onActivate();
        }
      }}
      role={table ? "row" : undefined}
      tabIndex={interactive ? 0 : undefined}
    >
      {thumbnail && <div className="shrink-0">{thumbnail}</div>}

      <div
        className={cx("flex min-w-0 flex-1 flex-col gap-0.5", table?.columns[0])}
        role={cellRole}
      >
        <span className="truncate text-label font-medium text-text">{title}</span>
        {subtitle && <span className="truncate text-overline text-text-secondary">{subtitle}</span>}
      </div>

      {columns?.map((node, index) => (
        <div className={cx("shrink-0", table?.columns[index + 1])} key={index} role={cellRole}>
          {node}
        </div>
      ))}

      {actions && (
        <div
          className={cx("flex shrink-0 items-center justify-center", table?.actionsClassName)}
          onClick={(event) => {
            event.stopPropagation();
          }}
          onDoubleClick={(event) => {
            event.stopPropagation();
          }}
          role={cellRole}
        >
          {actions}
        </div>
      )}
    </div>
  );
}
