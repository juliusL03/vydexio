import { Button } from "@/components/ui/button/Button";
import { Icon } from "@/components/ui/icon/Icon";
import { abbreviateHome } from "@/lib/format";

type WorkspaceCardProps = {
  readonly folderPath: string;
  readonly onRevealFolder: () => void;
  readonly onOpenLibrary: () => void;
};

/**
 * `3:1334` — 288×297 `Surface` card: 24px padding, 28px shield, 18px/600
 * title, 13px body, `DOWNLOAD FOLDER` label, 11px path and a full-width action.
 */
export function WorkspaceCard({ folderPath, onRevealFolder, onOpenLibrary }: WorkspaceCardProps) {
  const displayPath = abbreviateHome(folderPath);

  return (
    <aside className="flex w-full shrink-0 flex-col gap-4 rounded-lg border border-border bg-surface p-6 min-[1280px]:w-[288px]">
      <Icon className="text-primary-hover" name="shield" size={32} />

      <div className="flex flex-col gap-2">
        <h2 className="text-title font-semibold text-text">Your files. Your control.</h2>
        <p className="text-label text-text-secondary">
          A local library, not a cloud drive. Everything you download stays on your device.
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-micro font-semibold text-text-secondary">DOWNLOAD FOLDER</span>
        <button
          aria-label={`Open download folder (${displayPath})`}
          className="flex min-w-0 items-center gap-2 text-left text-overline text-text transition-colors duration-[120ms] hover:text-primary-hover"
          onClick={onRevealFolder}
          title="Open download folder"
          type="button"
        >
          <Icon className="shrink-0 text-text-secondary" name="folder" size={16} />
          <span className="truncate">{displayPath}</span>
        </button>
      </div>

      <Button className="mt-1 w-full" onClick={onOpenLibrary}>
        Open Media Library
      </Button>
    </aside>
  );
}
