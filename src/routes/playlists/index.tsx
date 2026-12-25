import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button/Button";
import { Dialog } from "@/components/ui/dialog/Dialog";
import { EmptyState } from "@/components/ui/empty-state/EmptyState";
import { Icon } from "@/components/ui/icon/Icon";
import { Input } from "@/components/ui/input/Input";
import { Menu, MenuItem } from "@/components/ui/menu/Menu";
import { useToast } from "@/components/ui/toast/toast-context";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { formatBytes } from "@/lib/format";
import { usePlayer } from "@/providers/PlayerProvider";
import type { LibraryItem, Page, Playlist, PlaylistItem, PlaylistKind } from "@/types/ipc";

function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function kindLabel(kind: PlaylistKind): string {
  switch (kind) {
    case "folder":
      return "Folder";
    case "jam":
      return "Jam";
    default:
      return "Playlist";
  }
}

function kindIcon(kind: PlaylistKind): "folder" | "list" | "music" {
  switch (kind) {
    case "folder":
      return "folder";
    case "jam":
      return "music";
    default:
      return "list";
  }
}

type CreateState = { kind: PlaylistKind } | null;

export function PlaylistsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const player = usePlayer();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createState, setCreateState] = useState<CreateState>(null);
  const [newName, setNewName] = useState("");
  const [renameTarget, setRenameTarget] = useState<Playlist | null>(null);
  const [renameName, setRenameName] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [addQuery, setAddQuery] = useState("");

  const playlistsQuery = useQuery({
    queryKey: ["playlists"],
    queryFn: () => invokeCommand<Playlist[]>("list_playlists"),
    staleTime: 10_000,
  });

  const playlists = useMemo(() => playlistsQuery.data ?? [], [playlistsQuery.data]);
  const effectiveSelectedId = useMemo(() => {
    if (selectedId && playlists.some((p) => p.id === selectedId)) return selectedId;
    return playlists[0]?.id ?? null;
  }, [playlists, selectedId]);

  const selected = playlists.find((p) => p.id === effectiveSelectedId) ?? null;

  const itemsQuery = useQuery({
    queryKey: ["playlist-items", effectiveSelectedId],
    queryFn: () =>
      invokeCommand<PlaylistItem[]>("list_playlist_items", { id: effectiveSelectedId! }),
    enabled: Boolean(effectiveSelectedId),
    staleTime: 5_000,
  });

  const items = itemsQuery.data ?? [];

  const libraryQuery = useQuery({
    queryKey: ["library-picker", addQuery],
    queryFn: () =>
      invokeCommand<Page<LibraryItem>>("list_library", {
        ...(addQuery.trim() ? { query: addQuery.trim() } : {}),
        sort: "newest",
        view: "list",
        limit: 50,
      }),
    enabled: addOpen,
    staleTime: 10_000,
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; kind: PlaylistKind }) =>
      invokeCommand<Playlist>("create_playlist", payload),
    onSuccess: async (created) => {
      setCreateState(null);
      setNewName("");
      setSelectedId(created.id);
      await queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast({ title: `${kindLabel(created.kind)} created`, tone: "success" });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const renameMutation = useMutation({
    mutationFn: (payload: { id: string; name: string }) =>
      invokeCommand<Playlist>("rename_playlist", payload),
    onSuccess: async () => {
      setRenameTarget(null);
      setRenameName("");
      await queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast({ title: "Name updated", tone: "success" });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => invokeCommand<{ ok: true }>("delete_playlist", { id }),
    onSuccess: async (_res, id) => {
      if (effectiveSelectedId === id) setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast({ title: "Deleted", tone: "info" });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const addMutation = useMutation({
    mutationFn: (payload: { playlistId: string; libraryItemId: string }) =>
      invokeCommand<PlaylistItem>("add_to_playlist", payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["playlist-items", effectiveSelectedId] });
      await queryClient.invalidateQueries({ queryKey: ["playlists"] });
      toast({ title: "Added to list", tone: "success" });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const removeMutation = useMutation({
    mutationFn: (payload: { playlistId: string; itemId: string }) =>
      invokeCommand<{ ok: true }>("remove_from_playlist", payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["playlist-items", effectiveSelectedId] });
      await queryClient.invalidateQueries({ queryKey: ["playlists"] });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  // keep seek slider from fighting timeupdate
  const [seeking, setSeeking] = useState(false);
  const [seekValue, setSeekValue] = useState(0);

  const progressMax = player.duration > 0 ? player.duration : 0;
  const progressValue = Math.min(seeking ? seekValue : player.currentTime, progressMax || 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-[28px] font-semibold leading-8 text-text">Playlists</h2>
          <p className="text-[14px] text-text-secondary">
            Build playlists, folders, and jams — then play them right here.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setCreateState({ kind: "folder" });
              setNewName("");
            }}
          >
            <Icon className="mr-2" name="folder" size={16} />
            New folder
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setCreateState({ kind: "jam" });
              setNewName("");
            }}
          >
            <Icon className="mr-2" name="music" size={16} />
            New jam
          </Button>
          <Button
            onClick={() => {
              setCreateState({ kind: "playlist" });
              setNewName("");
            }}
          >
            <Icon className="mr-2" name="plus" size={16} />
            New playlist
          </Button>
        </div>
      </div>

      <div className="mt-6 grid min-h-0 flex-1 grid-cols-[280px_minmax(0,1fr)] gap-4">
        <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-surface">
          <div className="border-b border-border px-4 py-3">
            <p className="text-[12px] font-medium uppercase tracking-[0.04em] text-text-secondary">
              Your collections
            </p>
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-2">
            {playlistsQuery.isLoading ? (
              <p className="px-2 py-4 text-[13px] text-text-secondary" role="status">
                Loading…
              </p>
            ) : playlists.length === 0 ? (
              <div className="px-2 py-6 text-center">
                <p className="text-[13px] text-text-secondary">No playlists yet.</p>
                <p className="mt-1 text-[12px] text-text-secondary">Create one to start playing.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {playlists.map((p) => {
                  const active = p.id === effectiveSelectedId;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(p.id)}
                        className={[
                          "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left",
                          active
                            ? "bg-selection text-text"
                            : "text-text-secondary hover:bg-elevated hover:text-text",
                        ].join(" ")}
                      >
                        <Icon name={kindIcon(p.kind)} size={18} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium">{p.name}</span>
                          <span className="block text-[11px] opacity-80">
                            {kindLabel(p.kind)} · {p.itemCount}{" "}
                            {p.itemCount === 1 ? "item" : "items"}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <div className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-surface">
          {!selected ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState
                description="Create a playlist, folder, or jam, then add media from your library."
                icon="list"
                title="No collection selected"
              />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Icon
                      name={kindIcon(selected.kind)}
                      size={18}
                      className="text-text-secondary"
                    />
                    <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-text-secondary">
                      {kindLabel(selected.kind)}
                    </p>
                  </div>
                  <h3 className="mt-1 truncate text-[20px] font-semibold text-text">
                    {selected.name}
                  </h3>
                  <p className="mt-1 text-[12px] text-text-secondary">
                    {items.length} {items.length === 1 ? "track" : "tracks"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      if (items.length === 0) {
                        toast({ title: "Add some tracks first.", tone: "warning" });
                        return;
                      }
                      player.playFromList(items, 0, player.shuffle);
                    }}
                  >
                    <Icon className="mr-2" name="play" size={16} />
                    Play
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setAddOpen(true);
                      setAddQuery("");
                    }}
                  >
                    <Icon className="mr-2" name="plus" size={16} />
                    Add tracks
                  </Button>
                  <Menu
                    label={`Actions for ${selected.name}`}
                    trigger={
                      <button
                        aria-label={`Actions for ${selected.name}`}
                        className="inline-flex size-10 items-center justify-center rounded-md border border-border bg-elevated text-text-secondary hover:text-text"
                        type="button"
                      >
                        <Icon name="menu-more" size={18} />
                      </button>
                    }
                  >
                    <MenuItem
                      onSelect={() => {
                        setRenameTarget(selected);
                        setRenameName(selected.name);
                      }}
                    >
                      Rename
                    </MenuItem>
                    <MenuItem
                      icon="trash"
                      tone="danger"
                      onSelect={() => deleteMutation.mutate(selected.id)}
                    >
                      Delete {kindLabel(selected.kind).toLowerCase()}
                    </MenuItem>
                  </Menu>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-auto">
                {itemsQuery.isLoading ? (
                  <p className="px-5 py-8 text-[13px] text-text-secondary" role="status">
                    Loading tracks…
                  </p>
                ) : items.length === 0 ? (
                  <div className="px-5 py-10">
                    <EmptyState
                      description="Add media from your library to this list."
                      icon="music"
                      title="No tracks yet"
                      actionLabel="Add from library"
                      onAction={() => {
                        setAddOpen(true);
                        setAddQuery("");
                      }}
                    />
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {items.map((item, index) => {
                      const isCurrent = player.currentItem?.id === item.id;
                      return (
                        <li
                          key={item.id}
                          className={[
                            "grid grid-cols-[40px_minmax(0,1fr)_120px_90px_72px] items-center gap-3 px-5 py-3",
                            isCurrent ? "bg-selection/60" : "hover:bg-elevated/40",
                          ].join(" ")}
                        >
                          <button
                            type="button"
                            aria-label={
                              isCurrent && player.playing
                                ? `Pause ${item.title}`
                                : `Play ${item.title}`
                            }
                            className="inline-flex size-8 items-center justify-center rounded-sm text-text-secondary hover:text-text disabled:opacity-40"
                            disabled={item.missing}
                            onClick={() => {
                              if (isCurrent) {
                                player.togglePlayPause();
                              } else {
                                player.playFromList(items, index, player.shuffle);
                              }
                            }}
                            title={
                              item.missing
                                ? "File missing"
                                : isCurrent && player.playing
                                  ? "Pause"
                                  : "Play"
                            }
                          >
                            <Icon name={isCurrent && player.playing ? "pause" : "play"} size={16} />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={[
                                "truncate text-[13px] font-medium",
                                item.missing ? "text-text-secondary" : "text-text",
                              ].join(" ")}
                            >
                              {item.title}
                            </p>
                            <p className="truncate text-[11px] text-text-secondary">
                              {item.missing
                                ? "Missing on disk"
                                : (item.container?.toUpperCase() ?? item.mediaKind)}
                            </p>
                          </div>
                          <p className="truncate text-[12px] text-text-secondary">
                            {item.mediaKind}
                          </p>
                          <p className="text-[12px] text-text-secondary">
                            {formatDuration(item.durationSec)}
                          </p>
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              aria-label={`Remove ${item.title}`}
                              className="inline-flex size-8 items-center justify-center rounded-sm text-text-secondary hover:text-danger"
                              onClick={() =>
                                removeMutation.mutate({ playlistId: selected.id, itemId: item.id })
                              }
                              title="Remove from list"
                            >
                              <Icon name="trash" size={16} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}

          {/* Now playing / player bar (controls global player; playback continues across pages) */}
          <div className="border-t border-border bg-sidebar px-5 py-4">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-4">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-text">
                  {player.currentItem ? player.currentItem.title : "Nothing playing"}
                </p>
                <p className="truncate text-[11px] text-text-secondary">
                  {player.currentItem
                    ? `${player.currentItem.missing ? "Missing on disk" : "Playing in app"}${selected ? ` · ${selected.name}` : ""}`
                    : "Pick a playlist and press Play"}
                </p>
              </div>

              <div className="flex flex-col items-center gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Shuffle"
                    aria-pressed={player.shuffle}
                    className={[
                      "inline-flex size-9 items-center justify-center rounded-md",
                      player.shuffle
                        ? "bg-selection text-primary"
                        : "text-text-secondary hover:text-text",
                    ].join(" ")}
                    onClick={player.toggleShuffle}
                    title="Shuffle"
                  >
                    <Icon name="shuffle" size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Previous"
                    className="inline-flex size-9 items-center justify-center rounded-md text-text-secondary hover:text-text"
                    onClick={player.previous}
                    title="Previous"
                  >
                    <Icon name="previous" size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label={player.playing ? "Pause" : "Play"}
                    className="inline-flex size-10 items-center justify-center rounded-full bg-primary text-bg hover:bg-primary-hover"
                    onClick={() => {
                      if (!player.currentItem && items.length > 0) {
                        player.playFromList(items, 0, player.shuffle);
                      } else {
                        player.togglePlayPause();
                      }
                    }}
                    title={player.playing ? "Pause" : "Play"}
                  >
                    <Icon name={player.playing ? "pause" : "play"} size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next"
                    className="inline-flex size-9 items-center justify-center rounded-md text-text-secondary hover:text-text"
                    onClick={player.next}
                    title="Next"
                  >
                    <Icon name="next" size={18} />
                  </button>
                </div>
                <div className="flex w-full max-w-[520px] items-center gap-3">
                  <span className="w-10 text-right text-[11px] tabular-nums text-text-secondary">
                    {formatDuration(player.currentTime)}
                  </span>
                  <input
                    aria-label="Seek"
                    className="h-1.5 w-full cursor-pointer accent-[var(--color-primary)]"
                    max={progressMax || 0}
                    min={0}
                    step={0.1}
                    type="range"
                    value={progressValue}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setSeekValue(v);
                      player.seek(v);
                    }}
                    onMouseDown={() => {
                      setSeeking(true);
                      setSeekValue(player.currentTime);
                    }}
                    onMouseUp={() => setSeeking(false)}
                    onTouchStart={() => {
                      setSeeking(true);
                      setSeekValue(player.currentTime);
                    }}
                    onTouchEnd={() => setSeeking(false)}
                  />
                  <span className="w-10 text-[11px] tabular-nums text-text-secondary">
                    {formatDuration(player.duration)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  aria-label={player.muted ? "Unmute" : "Mute"}
                  className="inline-flex size-9 items-center justify-center rounded-md text-text-secondary hover:text-text"
                  onClick={player.toggleMute}
                  title={player.muted ? "Unmute" : "Mute"}
                >
                  <Icon
                    name={player.muted || player.volume === 0 ? "volume-mute" : "volume"}
                    size={18}
                  />
                </button>
                <input
                  aria-label="Volume"
                  className="h-1.5 w-28 cursor-pointer accent-[var(--color-primary)]"
                  max={1}
                  min={0}
                  step={0.01}
                  type="range"
                  value={player.muted ? 0 : player.volume}
                  onChange={(e) => player.setVolume(Number(e.target.value))}
                />
              </div>
            </div>
            <p className="mt-3 text-[11px] text-text-secondary">
              Playback continues while you browse other pages.
            </p>
          </div>
        </div>
      </div>

      <Dialog
        open={createState !== null}
        onClose={() => setCreateState(null)}
        title={createState ? `New ${kindLabel(createState.kind).toLowerCase()}` : "New collection"}
        description="Give it a name. You can add tracks from your library after."
      >
        <div className="mt-4">
          <Input
            aria-label="Name"
            placeholder={
              createState?.kind === "jam"
                ? "My jam"
                : createState?.kind === "folder"
                  ? "My folder"
                  : "My playlist"
            }
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && createState && newName.trim()) {
                createMutation.mutate({ name: newName.trim(), kind: createState.kind });
              }
            }}
          />
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setCreateState(null)}>
            Cancel
          </Button>
          <Button
            loading={createMutation.isPending}
            disabled={!newName.trim() || !createState}
            onClick={() => {
              if (!createState) return;
              createMutation.mutate({ name: newName.trim(), kind: createState.kind });
            }}
          >
            Create
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={renameTarget !== null}
        onClose={() => setRenameTarget(null)}
        title="Rename"
        description="Update the name of this collection."
      >
        <div className="mt-4">
          <Input
            aria-label="Name"
            value={renameName}
            onChange={(e) => setRenameName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && renameTarget && renameName.trim()) {
                renameMutation.mutate({ id: renameTarget.id, name: renameName.trim() });
              }
            }}
          />
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setRenameTarget(null)}>
            Cancel
          </Button>
          <Button
            loading={renameMutation.isPending}
            disabled={!renameName.trim() || !renameTarget}
            onClick={() => {
              if (!renameTarget) return;
              renameMutation.mutate({ id: renameTarget.id, name: renameName.trim() });
            }}
          >
            Save
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add from library"
        description={selected ? `Pick media to add to “${selected.name}”.` : "Pick media to add."}
      >
        <div className="mt-4">
          <Input
            aria-label="Search library"
            leadingIcon="search"
            placeholder="Search your library"
            value={addQuery}
            onChange={(e) => setAddQuery(e.target.value)}
          />
        </div>
        <div className="mt-4 max-h-[320px] overflow-auto rounded-md border border-border">
          {libraryQuery.isLoading ? (
            <p className="px-4 py-6 text-[13px] text-text-secondary">Loading library…</p>
          ) : (libraryQuery.data?.items.length ?? 0) === 0 ? (
            <p className="px-4 py-6 text-[13px] text-text-secondary">
              No library items found. Download some media first.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {(libraryQuery.data?.items ?? []).map((item) => {
                const already = items.some((pi) => pi.libraryItemId === item.id);
                return (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-text">{item.title}</p>
                      <p className="truncate text-[11px] text-text-secondary">
                        {item.container?.toUpperCase() ?? item.mediaKind}
                        {item.sizeBytes ? ` · ${formatBytes(item.sizeBytes)}` : ""}
                        {item.missing ? " · Missing" : ""}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      disabled={already || item.missing || !selected}
                      onClick={() => {
                        if (!selected) return;
                        addMutation.mutate({ playlistId: selected.id, libraryItemId: item.id });
                      }}
                    >
                      {already ? "Added" : "Add"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="mt-6 flex justify-end">
          <Button variant="secondary" onClick={() => setAddOpen(false)}>
            Done
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
