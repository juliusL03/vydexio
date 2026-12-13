import type { ReactElement } from "react";
import { Menu, MenuItem } from "@/components/ui/menu/Menu";

type TriggerProps = { readonly trigger: ReactElement };

/** `3:5084` — 280×234: 8px padding, 4px gaps, 40px rows with 18px icons. */
export function FileActionsMenu({
  trigger,
  onOpenFile,
  onOpenFolder,
  onDownloadAgain,
  onRemoveHistoryEntry,
  onDeleteFile,
}: TriggerProps & {
  readonly onOpenFile?: () => void;
  readonly onOpenFolder?: () => void;
  readonly onDownloadAgain?: () => void;
  readonly onRemoveHistoryEntry?: () => void;
  readonly onDeleteFile?: () => void;
}) {
  return (
    <Menu label="File actions" panelClassName="w-[280px] gap-1 p-2" trigger={trigger}>
      <MenuItem className="h-10" icon="play" onSelect={onOpenFile}>
        Open file
      </MenuItem>
      <MenuItem className="h-10" icon="folder" onSelect={onOpenFolder}>
        Open containing folder
      </MenuItem>
      <MenuItem className="h-10" icon="refresh" onSelect={onDownloadAgain}>
        Download again
      </MenuItem>
      <MenuItem className="h-10" icon="x" onSelect={onRemoveHistoryEntry}>
        Remove history entry
      </MenuItem>
      <MenuItem className="h-10" icon="trash" onSelect={onDeleteFile} tone="danger">
        Delete local file…
      </MenuItem>
    </Menu>
  );
}

/**
 * Overview recent-row menu (`3:1286`): the subset of `FileActionsMenu` that the
 * route can honour today — open the file or reveal it. Kept separate so no
 * inert menu items are shown for actions that need a download/library row.
 */
export function RecentFileMenu({
  trigger,
  onOpenFile,
  onOpenFolder,
}: TriggerProps & {
  readonly onOpenFile?: () => void;
  readonly onOpenFolder?: () => void;
}) {
  return (
    <Menu label="Recent file actions" panelClassName="w-[240px] gap-1 p-2" trigger={trigger}>
      <MenuItem className="h-9" icon="play" onSelect={onOpenFile}>
        Open file
      </MenuItem>
      <MenuItem className="h-9" icon="folder" onSelect={onOpenFolder}>
        Open containing folder
      </MenuItem>
    </Menu>
  );
}

export type DateSortOption = "all" | "today" | "7d" | "30d" | "newest" | "oldest" | "largest";

const dateSortLabels: ReadonlyArray<readonly [DateSortOption, string]> = [
  ["all", "All dates"],
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["newest", "Newest first"],
  ["oldest", "Oldest first"],
  ["largest", "File size · Largest"],
];

/** `3:10112` — 280×380: 16px padding, 16px gaps, 36px rows. */
export function DateSortMenu({
  trigger,
  onSelect,
}: TriggerProps & { readonly onSelect?: (option: DateSortOption) => void }) {
  return (
    <Menu label="Date and sort options" panelClassName="w-[280px] gap-4 p-4" trigger={trigger}>
      {dateSortLabels.map(([value, label]) => (
        <MenuItem
          className="h-9"
          key={value}
          onSelect={() => {
            onSelect?.(value);
          }}
        >
          {label}
        </MenuItem>
      ))}
    </Menu>
  );
}

/** `3:10127` — 264×268: 12px padding, 16px gaps, 36px rows. */
export function QueueActionsMenu({
  trigger,
  onPause,
  onResume,
  onCancel,
  onRetry,
  onRemove,
}: TriggerProps & {
  readonly onPause?: () => void;
  readonly onResume?: () => void;
  readonly onCancel?: () => void;
  readonly onRetry?: () => void;
  readonly onRemove?: () => void;
}) {
  return (
    <Menu label="Queue actions" panelClassName="w-[264px] gap-4 p-3" trigger={trigger}>
      <MenuItem className="h-9" onSelect={onPause}>
        Pause
      </MenuItem>
      <MenuItem className="h-9" onSelect={onResume}>
        Resume
      </MenuItem>
      <MenuItem className="h-9" onSelect={onCancel}>
        Cancel download
      </MenuItem>
      <MenuItem className="h-9" onSelect={onRetry}>
        Retry
      </MenuItem>
      <MenuItem className="h-9" onSelect={onRemove}>
        Remove from queue
      </MenuItem>
    </Menu>
  );
}
