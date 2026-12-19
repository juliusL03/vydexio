import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge/Badge";
import { Button } from "@/components/ui/button/Button";
import { EmptyState } from "@/components/ui/empty-state/EmptyState";
import { Icon } from "@/components/ui/icon/Icon";
import { Input } from "@/components/ui/input/Input";
import { Menu, MenuItem } from "@/components/ui/menu/Menu";
import { Dialog } from "@/components/ui/dialog/Dialog";
import { MediaThumb } from "@/components/ui/media-thumb/MediaThumb";
import { useToast } from "@/components/ui/toast/toast-context";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { formatBytes } from "@/lib/format";
import type { HistoryEntry, Page } from "@/types/ipc";

type KindFilter = "all" | "video" | "audio";
type OutcomeFilter = "all" | "completed" | "failed" | "canceled" | "restricted";
type Sort = "newest" | "oldest" | "largest";

const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "video", label: "Video" },
  { id: "audio", label: "Audio" },
];

const OUTCOME_FILTERS: { id: OutcomeFilter; label: string }[] = [
  { id: "all", label: "Any outcome" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" },
  { id: "canceled", label: "Canceled" },
  { id: "restricted", label: "Restricted" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "largest", label: "Largest first" },
];

function useDebounced(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h > 0) return `${h}:${String(mm).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function outcomeBadge(outcome: HistoryEntry["outcome"]): {
  label: string;
  status: "completed" | "failed" | "paused" | "waiting";
} {
  switch (outcome) {
    case "completed":
      return { label: "Completed", status: "completed" };
    case "failed":
      return { label: "Failed", status: "failed" };
    case "canceled":
      return { label: "Canceled", status: "paused" };
    case "restricted":
      return { label: "Restricted", status: "failed" };
  }
}

export function DownloadHistoryPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [outcome, setOutcome] = useState<OutcomeFilter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [confirmClear, setConfirmClear] = useState(false);
  const debounced = useDebounced(search, 250);

  const queryKey = ["history", { q: debounced, kind, outcome, sort }] as const;

  const history = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      invokeCommand<Page<HistoryEntry>>("list_history", {
        ...(debounced ? { query: debounced } : {}),
        ...(kind !== "all" ? { kind } : {}),
        ...(outcome !== "all" ? { outcome } : {}),
        sort,
        ...(pageParam ? { cursor: pageParam } : {}),
        limit: 50,
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 10_000,
  });

  const items = useMemo(() => history.data?.pages.flatMap((p) => p.items) ?? [], [history.data]);
  const total = history.data?.pages[0]?.total ?? 0;
  const hasFilters = debounced.trim().length > 0 || kind !== "all" || outcome !== "all";

  const removeMutation = useMutation({
    mutationFn: (id: string) => invokeCommand<{ ok: true }>("remove_history_entry", { id }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["history"] });
      toast({ title: "History entry removed", tone: "info" });
    },
    onError: (error) => {
      toast({ title: normalizeError(error).message, tone: "danger" });
    },
  });

  const clearMutation = useMutation({
    mutationFn: () => invokeCommand<{ removed: number }>("clear_history"),
    onSuccess: async (result) => {
      setConfirmClear(false);
      await queryClient.invalidateQueries({ queryKey: ["history"] });
      toast({
        title:
          result.removed === 1
            ? "1 history entry cleared"
            : `${result.removed} history entries cleared`,
        tone: "success",
      });
    },
    onError: (error) => {
      toast({ title: normalizeError(error).message, tone: "danger" });
    },
  });

  const openPath = async (path: string | undefined) => {
    if (!path) return;
    try {
      await invokeCommand("open_file", { path });
    } catch (error) {
      toast({ title: normalizeError(error).message, tone: "danger" });
    }
  };
  const revealPath = async (path: string | undefined) => {
    if (!path) return;
    try {
      await invokeCommand("reveal_in_folder", { path });
    } catch (error) {
      toast({ title: normalizeError(error).message, tone: "danger" });
    }
  };
  const copySource = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Source URL copied", tone: "success" });
    } catch {
      toast({ title: "Could not copy the source URL.", tone: "danger" });
    }
  };

  const isNever = !hasFilters && total === 0 && !history.isLoading;
  const isNoMatches = hasFilters && total === 0 && !history.isLoading;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-[28px] font-semibold leading-8 text-text">Download History</h1>
          <p className="text-[14px] text-text-secondary">
            A record of what was downloaded, when, and where it came from.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button disabled={total === 0} onClick={() => setConfirmClear(true)} variant="secondary">
            Clear history
          </Button>
        </div>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="w-[320px]">
            <Input
              aria-label="Search history"
              leadingIcon="search"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or source"
              value={search}
            />
          </div>
          <Menu
            label="Sort history"
            trigger={
              <button
                className="inline-flex h-11 items-center gap-2 rounded-md border border-border bg-surface px-4 text-[13px] text-text"
                type="button"
              >
                <span>{SORTS.find((s) => s.id === sort)?.label ?? "Newest first"}</span>
              </button>
            }
          >
            {SORTS.map((s) => (
              <MenuItem key={s.id} onSelect={() => setSort(s.id)}>
                {s.label}
                {sort === s.id ? " ✓" : ""}
              </MenuItem>
            ))}
          </Menu>
        </div>
        <p className="text-[12px] text-text-secondary">
          {total} {total === 1 ? "entry" : "entries"}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-4">
        <div className="flex items-center gap-2">
          {KIND_FILTERS.map((f) => {
            const selected = kind === f.id;
            return (
              <button
                key={f.id}
                aria-pressed={selected}
                className={[
                  "rounded-md px-3 py-2 text-[12px] font-medium",
                  selected
                    ? "bg-selection text-text"
                    : "bg-transparent text-text-secondary hover:bg-elevated hover:text-text",
                ].join(" ")}
                onClick={() => setKind(f.id)}
                type="button"
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="h-5 w-px bg-border" aria-hidden="true" />
        <div className="flex items-center gap-2">
          {OUTCOME_FILTERS.map((f) => {
            const selected = outcome === f.id;
            return (
              <button
                key={f.id}
                aria-pressed={selected}
                className={[
                  "rounded-md px-3 py-2 text-[12px] font-medium",
                  selected
                    ? "bg-selection text-text"
                    : "bg-transparent text-text-secondary hover:bg-elevated hover:text-text",
                ].join(" ")}
                onClick={() => setOutcome(f.id)}
                type="button"
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 min-h-0 flex-1 overflow-auto rounded-lg border border-border bg-surface">
        <div className="grid grid-cols-[72px_minmax(0,2fr)_120px_120px_120px_120px_180px_72px] items-center gap-4 border-b border-border px-4 py-3 text-[11px] font-medium text-text-secondary">
          <span>Media</span>
          <span>Title</span>
          <span>Type</span>
          <span>Size</span>
          <span>Duration</span>
          <span>Outcome</span>
          <span>Date</span>
          <span className="text-right">Actions</span>
        </div>

        {history.isLoading ? (
          <div className="p-6 text-[13px] text-text-secondary" role="status">
            Loading history…
          </div>
        ) : isNever ? (
          <div className="p-6">
            <EmptyState
              description="Completed and failed downloads will appear here."
              icon="history"
              title="No download history yet"
            />
          </div>
        ) : isNoMatches ? (
          <div className="p-6">
            <EmptyState
              actionLabel="Clear filters"
              description="Try a different search or filter."
              icon="search"
              onAction={() => {
                setSearch("");
                setKind("all");
                setOutcome("all");
              }}
              title="No matching history"
            />
          </div>
        ) : (
          <div>
            {items.map((item) => {
              const badge = outcomeBadge(item.outcome);
              const hasFile = item.outcome === "completed" && Boolean(item.filePath);
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-[72px_minmax(0,2fr)_120px_120px_120px_120px_180px_72px] items-center gap-4 border-b border-border px-4 py-3 last:border-b-0"
                >
                  <div className="h-[44px] w-[64px] overflow-hidden rounded-md">
                    <MediaThumb kind={item.mediaKind === "audio" ? "audio" : "video"} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-text" title={item.title}>
                      {item.title}
                    </p>
                    <p
                      className="mt-1 truncate text-[11px] text-text-secondary"
                      title={item.sourceSite ?? item.sourceUrl}
                    >
                      {item.sourceSite ?? item.sourceUrl}
                    </p>
                  </div>
                  <span className="text-[12px] text-text-secondary">
                    {item.mediaKind === "audio" ? "Audio" : "Video"}
                  </span>
                  <span className="text-[12px] text-text-secondary">
                    {item.fileSizeBytes ? formatBytes(item.fileSizeBytes) : "—"}
                  </span>
                  <span className="text-[12px] text-text-secondary">
                    {formatDuration(item.durationSec)}
                  </span>
                  <div>
                    <Badge label={badge.label} status={badge.status} />
                    {item.outcome !== "completed" && item.errorCode ? (
                      <p className="mt-1 text-[10px] text-text-secondary">{item.errorCode}</p>
                    ) : null}
                  </div>
                  <span className="text-[12px] text-text-secondary">
                    {formatDateTime(item.occurredAt)}
                  </span>
                  <div className="flex justify-end">
                    <Menu
                      label={`Actions for ${item.title}`}
                      trigger={
                        <button
                          aria-label={`Actions for ${item.title}`}
                          className="inline-flex size-8 items-center justify-center rounded-sm text-text-secondary hover:text-text"
                          type="button"
                        >
                          <Icon name="menu-more" size={18} />
                        </button>
                      }
                    >
                      <MenuItem disabled={!hasFile} onSelect={() => void openPath(item.filePath)}>
                        Open file
                      </MenuItem>
                      <MenuItem disabled={!hasFile} onSelect={() => void revealPath(item.filePath)}>
                        Reveal in folder
                      </MenuItem>
                      <MenuItem onSelect={() => void copySource(item.sourceUrl)}>
                        Copy source URL
                      </MenuItem>
                      <MenuItem onSelect={() => removeMutation.mutate(item.id)}>
                        Remove entry
                      </MenuItem>
                    </Menu>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="text-[12px] text-text-secondary">
          Showing {items.length} of {total} {total === 1 ? "entry" : "entries"}
        </p>
        {history.hasNextPage ? (
          <Button
            disabled={history.isFetchingNextPage}
            onClick={() => void history.fetchNextPage()}
            variant="secondary"
          >
            {history.isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        ) : null}
      </div>

      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="Clear download history"
        description={`This will remove ${total} ${total === 1 ? "entry" : "entries"} from history. Files on disk will not be deleted.`}
        actions={
          <>
            <Button onClick={() => setConfirmClear(false)} variant="secondary">
              Keep history
            </Button>
            <Button
              disabled={clearMutation.isPending}
              onClick={() => clearMutation.mutate()}
              variant="danger"
            >
              {clearMutation.isPending ? "Clearing…" : "Clear history"}
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-text-secondary">
          You can remove history safely. Your downloaded files stay in their folder.
        </p>
      </Dialog>
    </div>
  );
}
