import { useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/ui/empty-state/EmptyState";
import { StatCard } from "@/components/ui/stat-card/StatCard";
import { useToast } from "@/components/ui/toast/toast-context";
import { createFixtureOverview } from "@/lib/fixtures";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { useBootstrap } from "@/providers/bootstrap-context";
import type { LibraryItem } from "@/types/ipc";
import type { OverviewData } from "@/types/overview";
import { OverviewView } from "./OverviewView";
import { QuickDownloadCard } from "./QuickDownloadCard";
import { RecentList } from "./RecentList";
import { Welcome } from "./Welcome";

/** Shell-accurate placeholder while `app_bootstrap` is in flight. */
function OverviewLoading() {
  return (
    <div className="flex flex-col gap-6">
      <Welcome />
      <QuickDownloadCard
        disabled
        disabledReason="Starting the local workspace…"
        onAnalyze={() => {}}
      />
      <div className="grid gap-4 min-[1280px]:grid-cols-3">
        <StatCard caption="Reading local data…" icon="download" label="Total Downloads" value="—" />
        <StatCard
          caption="Reading local data…"
          icon="check"
          label="Completed Downloads"
          tone="success"
          value="—"
        />
        <StatCard
          caption="Reading local data…"
          icon="refresh"
          label="Active Downloads"
          tone="primary"
          value="—"
        />
      </div>
      <RecentList
        items={[]}
        loading
        onOpen={() => {}}
        onReveal={() => {}}
        onViewHistory={() => {}}
      />
    </div>
  );
}

/**
 * `/` — Overview. Fetches one bootstrap payload (see `BootstrapProvider`) and
 * turns its typed result into `OverviewView`; no counting or aggregation is
 * done here.
 */
export function OverviewPage() {
  const state = useBootstrap();
  const navigate = useNavigate();
  const { toast } = useToast();
  // A route rendered without a provider (isolated story/test) uses the design
  // fixture rather than a blank screen.
  const data: OverviewData | null = state === null ? createFixtureOverview("normal") : state.data;

  function revealPath(path: string) {
    void invokeCommand("reveal_in_folder", { path }).catch((error: unknown) => {
      const normalized = normalizeError(error);
      toast({
        tone: "danger",
        title: "Could not open that location",
        description: normalized.message,
      });
      if (normalized.code === "E_NOT_FOUND" || normalized.code === "E_PATH_INVALID") {
        void navigate("/settings");
      }
    });
  }

  function openItem(item: LibraryItem) {
    if (item.missing) {
      return;
    }
    void invokeCommand("open_file", { path: item.path }).catch((error: unknown) => {
      toast({
        tone: "danger",
        title: "Could not open that file",
        description: normalizeError(error).message,
      });
    });
  }

  if (state !== null && state.error && !state.data) {
    return (
      <EmptyState
        actionLabel="Try again"
        description={state.error.message}
        icon="warning"
        onAction={state.refresh}
        title="Local workspace unavailable"
      />
    );
  }

  if (data === null) {
    return <OverviewLoading />;
  }

  return (
    <OverviewView
      data={data}
      onAnalyze={(url) => {
        void navigate(`/new-download?url=${encodeURIComponent(url)}`);
      }}
      onNewDownload={() => {
        void navigate("/new-download");
      }}
      onOpenItem={openItem}
      onOpenLibrary={() => {
        void navigate("/library");
      }}
      onRevealFolder={() => {
        revealPath(data.bootstrap.settings.downloadFolder);
      }}
      onRevealItem={(item) => {
        revealPath(item.path);
      }}
      onViewHistory={() => {
        void navigate("/history");
      }}
    />
  );
}
