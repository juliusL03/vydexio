import { useEffect, useMemo, useState } from "react";
import { convertFileSrc, isTauri } from "@tauri-apps/api/core";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button/Button";
import { Dialog } from "@/components/ui/dialog/Dialog";
import { EmptyState } from "@/components/ui/empty-state/EmptyState";
import { Icon } from "@/components/ui/icon/Icon";
import { Input } from "@/components/ui/input/Input";
import { MediaCard } from "@/components/ui/media-card/MediaCard";
import { MediaThumb } from "@/components/ui/media-thumb/MediaThumb";
import { Menu, MenuItem } from "@/components/ui/menu/Menu";
import { useToast } from "@/components/ui/toast/toast-context";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { formatBytes } from "@/lib/format";
import type { LibraryFooterStats, LibraryItem, LibraryRefreshResult, Page } from "@/types/ipc";

type KindFilter = "all" | "video" | "audio" | "image";
type Sort = "newest" | "oldest" | "largest" | "name";
type View = "grid" | "list";

const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "video", label: "Video" },
  { id: "audio", label: "Audio" },
  { id: "image", label: "Image" },
];

const SORTS: { id: Sort; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "largest", label: "Largest" },
  { id: "name", label: "Name" },
];

const VIEW_KEY = "vydexio.library.view";

function useDebounced(value: string, delayMs: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDuration(seconds: number | undefined): string | undefined {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return undefined;
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h > 0) return `${h}:${String(mm).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function kindLabel(kind: LibraryItem["mediaKind"]): string {
  switch (kind) {
    case "video":
      return "Video";
    case "audio":
      return "Audio";
    case "image":
      return "Image";
    default:
      return "File";
  }
}

function mediaSrc(path: string): string {
  return isTauri() ? convertFileSrc(path) : path;
}

function canPreview(item: LibraryItem): boolean {
  if (item.missing) return false;
  return item.mediaKind === "video" || item.mediaKind === "audio" || item.mediaKind === "image";
}

function metaLine(item: LibraryItem): string {
  const parts: string[] = [];
  if (item.container) parts.push(item.container.toUpperCase());
  if (item.width && item.height) parts.push(`${item.height}p`);
  if (item.sizeBytes) parts.push(formatBytes(item.sizeBytes));
  if (parts.length === 0) parts.push(kindLabel(item.mediaKind));
  return parts.join(" · ");
}

export function MediaLibraryPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [view, setView] = useState<View>(() => {
    const stored = window.localStorage.getItem(VIEW_KEY);
    return stored === "list" ? "list" : "grid";
  });
  const [confirmDelete, setConfirmDelete] = useState<LibraryItem | null>(null);
  const [preview, setPreview] = useState<LibraryItem | null>(null);
  const debounced = useDebounced(search, 250);

  useEffect(() => {
    window.localStorage.setItem(VIEW_KEY, view);
  }, [view]);

  const queryKey = ["library", { q: debounced, kind, sort }] as const;

  const library = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      invokeCommand<Page<LibraryItem>>("list_library", {
        ...(debounced ? { query: debounced } : {}),
        ...(kind !== "all" ? { kind } : {}),
        sort,
        view,
        ...(pageParam ? { cursor: pageParam } : {}),
        limit: 50,
      }),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    staleTime: 10_000,
  });

  const statsQuery = useQuery({
    queryKey: ["library-stats"],
    queryFn: () => invokeCommand<LibraryFooterStats>("library_stats"),
    staleTime: 10_000,
  });

  const items = useMemo(() => library.data?.pages.flatMap((p) => p.items) ?? [], [library.data]);
  const total = library.data?.pages[0]?.total ?? 0;
  const hasFilters = debounced.trim().length > 0 || kind !== "all";

  const refreshMutation = useMutation({
    mutationFn: () => invokeCommand<LibraryRefreshResult>("library_refresh"),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ["library-stats"] });
      toast({
        title: "Library refreshed",
        description: `${result.scanned} checked · ${result.missing} missing`,
        tone: "info",
      });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => invokeCommand<{ ok: true }>("remove_library_item", { id }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ["library-stats"] });
      toast({ title: "Removed from library", tone: "info" });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => invokeCommand<{ ok: true }>("delete_library_file", { id }),
    onSuccess: async () => {
      setConfirmDelete(null);
      await queryClient.invalidateQueries({ queryKey: ["library"] });
      await queryClient.invalidateQueries({ queryKey: ["library-stats"] });
      toast({ title: "File moved to trash", tone: "success" });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const openPath = async (item: LibraryItem) => {
    if (item.missing) return;
    try {
      await invokeCommand("open_file", { path: item.path });
    } catch (error) {
      toast({ title: normalizeError(error).message, tone: "danger" });
    }
  };
  const revealPath = async (item: LibraryItem) => {
    if (item.missing) return;
    try {
      await invokeCommand("reveal_in_folder", { path: item.path });
    } catch (error) {
      toast({ title: normalizeError(error).message, tone: "danger" });
    }
  };

  const isNever = !hasFilters && total === 0 && !library.isLoading;
  const isNoMatches = hasFilters && total === 0 && !library.isLoading;

  const footerCount = statsQuery.data?.count ?? total;
  const footerBytes = statsQuery.data?.totalBytes ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-[28px] font-semibold leading-8 text-text">Media Library</h2>
          <p className="text-[14px] text-text-secondary">
            Everything downloaded locally, organized and ready to use.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            loading={refreshMutation.isPending}
            onClick={() => refreshMutation.mutate()}
            variant="secondary"
          >
            <Icon className="mr-2" name="refresh" size={16} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="mt-6 flex items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="w-[320px]">
            <Input
              aria-label="Search library"
              leadingIcon="search"
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title"
              value={search}
            />
          </div>
          <Menu
            label="Sort library"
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
        <div className="flex items-center gap-2 rounded-md border border-border bg-surface p-1">
          {(["grid", "list"] as const).map((v) => (
            <button
              key={v}
              aria-label={`${v} view`}
              aria-pressed={view === v}
              className={[
                "rounded px-3 py-2 text-[12px] font-medium",
                view === v ? "bg-selection text-text" : "text-text-secondary hover:text-text",
              ].join(" ")}
              onClick={() => setView(v)}
              type="button"
            >
              <span className="inline-flex items-center gap-2">
                <Icon name={v === "grid" ? "grid" : "list"} size={16} />
                {v === "grid" ? "Grid" : "List"}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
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

      <div className="mt-6 min-h-0 flex-1 overflow-auto pb-2">
        {library.isLoading ? (
          <div className="py-10 text-[13px] text-text-secondary" role="status">
            Loading library…
          </div>
        ) : isNever ? (
          <div className="py-10">
            <EmptyState
              description="Completed downloads will appear here. Your files stay on your device."
              icon="folder"
              title="Your library is empty"
            />
          </div>
        ) : isNoMatches ? (
          <div className="py-10">
            <EmptyState
              description="Try a different title or clear the filters."
              icon="search"
              title="No media matches this view"
            />
          </div>
        ) : view === "grid" ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(232px,1fr))] gap-4">
            {items.map((item) => (
              <MediaCard
                key={item.id}
                actions={
                  <div className="flex items-center gap-1">
                    <button
                      aria-label={item.missing ? `Remove ${item.title}` : `Delete ${item.title}`}
                      className="inline-flex size-8 items-center justify-center rounded-sm text-text-secondary hover:text-danger"
                      type="button"
                      onClick={() =>
                        item.missing ? removeMutation.mutate(item.id) : setConfirmDelete(item)
                      }
                      title={item.missing ? "Remove from library" : "Delete file"}
                    >
                      <Icon name="trash" size={16} />
                    </button>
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
                      <MenuItem
                        icon="file"
                        disabled={item.missing}
                        onSelect={() => void openPath(item)}
                      >
                        Open
                      </MenuItem>
                      <MenuItem
                        icon="folder"
                        disabled={item.missing}
                        onSelect={() => void revealPath(item)}
                      >
                        Reveal in folder
                      </MenuItem>
                      <MenuItem
                        icon="copy"
                        onSelect={() =>
                          void navigator.clipboard
                            .writeText(item.path)
                            .then(() => toast({ title: "Path copied", tone: "success" }))
                            .catch(() => toast({ title: "Could not copy path.", tone: "danger" }))
                        }
                      >
                        Copy path
                      </MenuItem>
                      <MenuItem
                        icon="play"
                        disabled={!canPreview(item)}
                        onSelect={() => setPreview(item)}
                      >
                        Preview
                      </MenuItem>
                      {item.missing ? (
                        <MenuItem icon="trash" onSelect={() => removeMutation.mutate(item.id)}>
                          Remove from library
                        </MenuItem>
                      ) : (
                        <MenuItem
                          icon="trash"
                          tone="danger"
                          onSelect={() => setConfirmDelete(item)}
                        >
                          Delete file…
                        </MenuItem>
                      )}
                    </Menu>
                  </div>
                }
                date={formatDateTime(item.addedAt)}
                meta={metaLine(item)}
                onOpen={item.missing ? undefined : () => void openPath(item)}
                status={item.missing ? "Missing on disk" : "Local file"}
                statusTone={item.missing ? "error" : "success"}
                thumbnail={
                  <div className="relative">
                    <MediaThumb
                      label={item.title}
                      className="h-33 w-full"
                      kind={
                        item.mediaKind === "image"
                          ? "image"
                          : item.mediaKind === "audio"
                            ? "audio"
                            : "video"
                      }
                      src={
                        item.thumbnailPath && !item.missing
                          ? mediaSrc(item.thumbnailPath)
                          : undefined
                      }
                    />
                    {formatDuration(item.durationSec) ? (
                      <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
                        {formatDuration(item.durationSec)}
                      </span>
                    ) : null}
                    {item.missing ? (
                      <div
                        className="absolute inset-0 rounded-md bg-surface/40"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                }
                title={item.title}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-border bg-surface">
            <div className="grid grid-cols-[minmax(0,1.8fr)_120px_120px_140px_120px_72px] gap-3 border-b border-border px-4 py-3 text-[11px] font-medium uppercase tracking-[0.04em] text-text-secondary">
              <span>Title</span>
              <span>Kind</span>
              <span>Size</span>
              <span>Duration</span>
              <span>Added</span>
              <span />
            </div>
            {items.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-[minmax(0,1.8fr)_120px_120px_140px_120px_72px] items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <MediaThumb
                    label={item.title}
                    className="h-10 w-16 shrink-0"
                    kind={
                      item.mediaKind === "image"
                        ? "image"
                        : item.mediaKind === "audio"
                          ? "audio"
                          : "video"
                    }
                    src={
                      item.thumbnailPath && !item.missing ? mediaSrc(item.thumbnailPath) : undefined
                    }
                  />
                  <div className="min-w-0">
                    <button
                      className={[
                        "block w-full truncate text-left text-[13px] font-medium",
                        item.missing ? "text-text-secondary" : "text-text hover:underline",
                      ].join(" ")}
                      disabled={item.missing}
                      onClick={() => void openPath(item)}
                      type="button"
                    >
                      {item.title}
                    </button>
                    <p className="truncate text-[11px] text-text-secondary">
                      {item.missing ? "Missing on disk" : item.path}
                    </p>
                  </div>
                </div>
                <span className="text-[12px] text-text-secondary">{kindLabel(item.mediaKind)}</span>
                <span className="text-[12px] text-text-secondary">
                  {item.sizeBytes ? formatBytes(item.sizeBytes) : "—"}
                </span>
                <span className="text-[12px] text-text-secondary">
                  {formatDuration(item.durationSec) ?? "—"}
                </span>
                <span className="text-[12px] text-text-secondary">
                  {formatDateTime(item.addedAt)}
                </span>
                <div className="flex items-center justify-end gap-1">
                  <button
                    aria-label={item.missing ? `Remove ${item.title}` : `Delete ${item.title}`}
                    className="inline-flex size-8 items-center justify-center rounded-sm text-text-secondary hover:text-danger"
                    type="button"
                    onClick={() =>
                      item.missing ? removeMutation.mutate(item.id) : setConfirmDelete(item)
                    }
                    title={item.missing ? "Remove from library" : "Delete file"}
                  >
                    <Icon name="trash" size={16} />
                  </button>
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
                    <MenuItem
                      icon="file"
                      disabled={item.missing}
                      onSelect={() => void openPath(item)}
                    >
                      Open
                    </MenuItem>
                    <MenuItem
                      icon="folder"
                      disabled={item.missing}
                      onSelect={() => void revealPath(item)}
                    >
                      Reveal in folder
                    </MenuItem>
                    <MenuItem
                      icon="copy"
                      onSelect={() =>
                        void navigator.clipboard
                          .writeText(item.path)
                          .then(() => toast({ title: "Path copied", tone: "success" }))
                          .catch(() => toast({ title: "Could not copy path.", tone: "danger" }))
                      }
                    >
                      Copy path
                    </MenuItem>
                    <MenuItem
                      icon="play"
                      disabled={!canPreview(item)}
                      onSelect={() => setPreview(item)}
                    >
                      Preview
                    </MenuItem>
                    {item.missing ? (
                      <MenuItem icon="trash" onSelect={() => removeMutation.mutate(item.id)}>
                        Remove from library
                      </MenuItem>
                    ) : (
                      <MenuItem icon="trash" tone="danger" onSelect={() => setConfirmDelete(item)}>
                        Delete file…
                      </MenuItem>
                    )}
                  </Menu>
                </div>
              </div>
            ))}
          </div>
        )}

        {library.hasNextPage ? (
          <div className="mt-6 flex justify-center">
            <Button
              loading={library.isFetchingNextPage}
              onClick={() => void library.fetchNextPage()}
              variant="secondary"
            >
              Load more
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-[12px] text-text-secondary">
        <span>
          {footerCount} {footerCount === 1 ? "item" : "items"}
          {footerBytes > 0 ? ` · ${formatBytes(footerBytes)}` : ""}
        </span>
        <span>{hasFilters ? `Showing ${total} matching` : "Local files only"}</span>
      </div>

      <Dialog
        actions={
          <>
            <Button onClick={() => setConfirmDelete(null)} variant="secondary">
              Cancel
            </Button>
            <Button
              loading={deleteMutation.isPending}
              onClick={() => confirmDelete && deleteMutation.mutate(confirmDelete.id)}
              variant="danger"
            >
              Move to trash
            </Button>
          </>
        }
        description={
          confirmDelete
            ? `"${confirmDelete.title}" will be moved to the OS trash. You can restore it from there.`
            : undefined
        }
        onClose={() => setConfirmDelete(null)}
        open={confirmDelete !== null}
        title="Delete file?"
      />

      <Dialog
        actions={
          <>
            {preview && !preview.missing ? (
              <Button onClick={() => void openPath(preview)} variant="secondary">
                Open in default app
              </Button>
            ) : null}
            <Button onClick={() => setPreview(null)} variant="primary">
              Close
            </Button>
          </>
        }
        description={preview ? metaLine(preview) : undefined}
        onClose={() => setPreview(null)}
        open={preview !== null}
        title={preview?.title ?? "Preview"}
      >
        {preview && !preview.missing ? (
          <div className="overflow-hidden rounded-md bg-black/5">
            {preview.mediaKind === "video" ? (
              <video className="max-h-[60vh] w-full" controls src={mediaSrc(preview.path)} />
            ) : preview.mediaKind === "audio" ? (
              <div className="p-6">
                <audio className="w-full" controls src={mediaSrc(preview.path)} />
              </div>
            ) : preview.mediaKind === "image" ? (
              <img
                alt={preview.title}
                className="max-h-[60vh] w-full object-contain"
                src={mediaSrc(preview.path)}
              />
            ) : (
              <div className="p-6 text-[13px] text-text-secondary">
                Preview is not available for this file type.{" "}
                <button className="underline" onClick={() => void openPath(preview)} type="button">
                  Open in default app
                </button>
              </div>
            )}
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
