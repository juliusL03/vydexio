import { EmptyState } from "@/components/ui/empty-state/EmptyState";
import { StatCard } from "@/components/ui/stat-card/StatCard";
import { formatBytes } from "@/lib/format";
import type { LibraryItem } from "@/types/ipc";
import type { OverviewData } from "@/types/overview";
import { QuickDownloadCard } from "./QuickDownloadCard";
import { RecentList } from "./RecentList";
import { Welcome } from "./Welcome";
import { WorkspaceCard } from "./WorkspaceCard";

type OverviewViewProps = {
  readonly data: OverviewData;
  readonly onAnalyze: (url: string) => void;
  readonly onOpenItem: (item: LibraryItem) => void;
  readonly onRevealItem: (item: LibraryItem) => void;
  readonly onRevealFolder: () => void;
  readonly onOpenLibrary: () => void;
  readonly onViewHistory: () => void;
  readonly onNewDownload: () => void;
};

function activeCaption(active: number, speedBps: number): string {
  if (active === 0) {
    return "Nothing downloading right now";
  }
  if (speedBps > 0) {
    return `${formatBytes(speedBps)}/s combined speed`;
  }
  return "Running now";
}

/**
 * Pure Overview composition: welcome, quick download, summary and recents. The
 * route owns data fetching and side effects so every state can be tested here.
 */
export function OverviewView({
  data,
  onAnalyze,
  onOpenItem,
  onRevealItem,
  onRevealFolder,
  onOpenLibrary,
  onViewHistory,
  onNewDownload,
}: OverviewViewProps) {
  const { bootstrap, recents } = data;
  const { stats, storage, firstRun, engine, settings } = bootstrap;
  const engineUnavailable = engine === "unavailable";
  const speedBps = bootstrap.queue.reduce((total, job) => total + (job.speedBps ?? 0), 0);
  const usedBytes = storage.downloadFolderBytes + storage.tempBytes;

  return (
    <div className="flex flex-col gap-6">
      <Welcome />

      <QuickDownloadCard
        disabled={engineUnavailable}
        disabledReason="Downloading is unavailable until the local engine starts."
        onAnalyze={onAnalyze}
      />

      {firstRun ? (
        <EmptyState
          actionLabel="New Download"
          description="Paste a supported media URL above to build your local collection."
          icon="download"
          onAction={onNewDownload}
          title="Your first download starts here."
          variant="inline"
        />
      ) : (
        <>
          <div className="grid gap-4 min-[1280px]:grid-cols-3">
            <StatCard
              caption={`${formatBytes(usedBytes)} saved to your device`}
              icon="download"
              label="Total Downloads"
              value={stats.total}
            />
            <StatCard
              caption="All files available locally"
              icon="check"
              label="Completed Downloads"
              tone="success"
              value={stats.completed}
            />
            <StatCard
              caption={activeCaption(stats.active, speedBps)}
              icon="refresh"
              label="Active Downloads"
              tone="primary"
              value={stats.active}
            />
          </div>

          <div className="flex flex-col items-start gap-4 min-[1280px]:flex-row">
            <RecentList
              empty={
                <EmptyState
                  description="Files you download will appear here."
                  icon="download"
                  title="No recent files yet"
                  variant="inline"
                />
              }
              items={recents}
              onOpen={onOpenItem}
              onReveal={onRevealItem}
              onViewHistory={onViewHistory}
            />
            <WorkspaceCard
              folderPath={settings.downloadFolder}
              onOpenLibrary={onOpenLibrary}
              onRevealFolder={onRevealFolder}
            />
          </div>
        </>
      )}
    </div>
  );
}
