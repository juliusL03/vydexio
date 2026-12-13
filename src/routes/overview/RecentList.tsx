import type { ReactNode } from "react";
import { RecentFileMenu } from "@/components/menus/Menus";
import { Button } from "@/components/ui/button/Button";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/icon/Icon";
import { MediaRow } from "@/components/ui/media-row/MediaRow";
import { MediaThumb } from "@/components/ui/media-thumb/MediaThumb";
import { libraryMeta } from "@/lib/format";
import type { LibraryItem } from "@/types/ipc";

function thumbKind(kind: LibraryItem["mediaKind"]): "video" | "audio" | "image" | "document" {
  switch (kind) {
    case "audio":
      return "audio";
    case "image":
      return "image";
    case "other":
      return "document";
    default:
      return "video";
  }
}

type RecentListProps = {
  readonly items: readonly LibraryItem[];
  readonly onOpen: (item: LibraryItem) => void;
  readonly onReveal: (item: LibraryItem) => void;
  readonly onViewHistory: () => void;
  /** Shown instead of rows when `items` is empty. */
  readonly empty?: ReactNode;
  readonly loading?: boolean;
  readonly className?: string;
};

/**
 * `3:1280` — `Surface` panel (24px horizontal, 20px vertical padding, 16px
 * gaps) with an 18px/600 heading, a 112×40 secondary action and 44px rows.
 */
export function RecentList({
  items,
  onOpen,
  onReveal,
  onViewHistory,
  empty,
  loading = false,
  className,
}: RecentListProps) {
  return (
    <section
      className={cx(
        "flex min-w-0 flex-1 flex-col gap-4 rounded-lg border border-border bg-surface px-6 py-5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-title font-semibold text-text">Recent downloads</h2>
        <Button className="w-28" onClick={onViewHistory} variant="secondary">
          View history
        </Button>
      </div>

      {loading ? (
        <div aria-label="Loading recent downloads" className="flex flex-col" role="status">
          {[0, 1, 2].map((index) => (
            <div className="flex h-11 items-center gap-4 px-2" key={index}>
              <div className="h-11 w-16 shrink-0 rounded-md bg-thumb" />
              <div className="flex flex-1 flex-col gap-1.5">
                <div className="h-3 w-2/5 rounded-sm bg-border" />
                <div className="h-2.5 w-3/5 rounded-sm bg-border/60" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        empty
      ) : (
        <div className="flex flex-col">
          {items.map((item) => (
            <MediaRow
              actions={
                item.missing ? (
                  <Icon className="mx-3 text-warning" name="warning" size={18} />
                ) : (
                  <div className="flex items-center gap-3">
                    <Icon className="text-success" name="check" size={18} />
                    <RecentFileMenu
                      onOpenFile={() => {
                        onOpen(item);
                      }}
                      onOpenFolder={() => {
                        onReveal(item);
                      }}
                      trigger={
                        <button
                          aria-label={`More actions for ${item.title}`}
                          className="flex h-8 w-6 items-center justify-center rounded-sm text-text-secondary transition-colors duration-[120ms] hover:bg-elevated hover:text-text"
                          type="button"
                        >
                          <Icon name="menu-more" size={18} />
                        </button>
                      }
                    />
                  </div>
                )
              }
              className={cx("rounded-md px-2", !item.missing && "hover:bg-elevated")}
              key={item.id}
              onActivate={
                item.missing
                  ? undefined
                  : () => {
                      onOpen(item);
                    }
              }
              size="compact"
              subtitle={item.missing ? "Missing on disk" : libraryMeta(item)}
              thumbnail={
                <MediaThumb
                  className="h-11 w-16"
                  iconSize={18}
                  kind={thumbKind(item.mediaKind)}
                  missing={item.missing}
                />
              }
              title={item.title}
            />
          ))}
        </div>
      )}
    </section>
  );
}
