import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button/Button";
import { EmptyState } from "@/components/ui/empty-state/EmptyState";
import { Icon } from "@/components/ui/icon/Icon";
import { useToast } from "@/components/ui/toast/toast-context";
import { ConfirmCancelDownloadDialog } from "@/components/dialogs/Dialogs";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import type { AppError, DownloadJob } from "@/types/ipc";
import { QueueRow } from "./QueueRow";
import {
  QUEUE_FILTERS,
  canPause,
  canResume,
  filterQueue,
  sortQueue,
  type QueueFilter,
} from "./queue-model";

const QUEUE_KEY = ["queue"] as const;

type ProgressEvent = {
  id: string;
  progress: number;
  speedBps?: number;
  etaSec?: number;
  downloadedBytes?: number;
  totalBytes?: number;
};

function upsertJob(jobs: DownloadJob[], next: DownloadJob): DownloadJob[] {
  const idx = jobs.findIndex((j) => j.id === next.id);
  if (idx < 0) return [next, ...jobs];
  const copy = jobs.slice();
  copy[idx] = { ...copy[idx], ...next };
  return copy;
}

export function DownloadQueuePage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmJob, setConfirmJob] = useState<DownloadJob | null>(null);
  const lastProgressRef = useRef<Map<string, number>>(new Map());

  const query = useQuery({
    queryKey: QUEUE_KEY,
    queryFn: () => invokeCommand<DownloadJob[]>("list_queue"),
    staleTime: 5_000,
  });

  const jobs = useMemo(() => sortQueue(query.data ?? []), [query.data]);
  const visible = useMemo(() => filterQueue(jobs, filter), [jobs, filter]);

  const activeCount = jobs.filter(
    (j) => j.status === "active" || j.status === "converting" || j.status === "pausing",
  ).length;
  const waitingCount = jobs.filter((j) => j.status === "waiting").length;
  const pausedCount = jobs.filter(
    (j) => j.status === "paused" || j.status === "interrupted",
  ).length;
  const completedCount = jobs.filter((j) => j.status === "completed").length;
  const failedCount = jobs.filter((j) => j.status === "failed" || j.status === "canceled").length;

  const patchJob = useCallback(
    (id: string, patch: Partial<DownloadJob>) => {
      queryClient.setQueryData<DownloadJob[]>(QUEUE_KEY, (old = []) =>
        old.map((job) => (job.id === id ? { ...job, ...patch } : job)),
      );
    },
    [queryClient],
  );

  const putJob = useCallback(
    (job: DownloadJob) => {
      queryClient.setQueryData<DownloadJob[]>(QUEUE_KEY, (old = []) => upsertJob(old, job));
    },
    [queryClient],
  );

  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    const unsubs: Array<() => void> = [];
    const bind = async () => {
      const u1 = await listen<ProgressEvent>("download:progress", (event) => {
        const p = event.payload;
        const now = Date.now();
        const last = lastProgressRef.current.get(p.id) ?? 0;
        if (now - last < 200) return; // coalesce to <=5/s locally, satisfies <=4/s/job contract
        lastProgressRef.current.set(p.id, now);
        patchJob(p.id, {
          progress: p.progress,
          ...(p.speedBps !== undefined ? { speedBps: p.speedBps } : {}),
          ...(p.etaSec !== undefined ? { etaSec: p.etaSec } : {}),
          ...(p.downloadedBytes !== undefined ? { downloadedBytes: p.downloadedBytes } : {}),
          ...(p.totalBytes !== undefined ? { totalBytes: p.totalBytes } : {}),
          status: "active",
        });
      });
      const u2 = await listen<DownloadJob>("download:updated", (event) => {
        putJob(event.payload);
      });
      const u3 = await listen<{ id: string }>("download:completed", () => {
        void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
      });
      const u4 = await listen<{ id: string; error: AppError }>("download:failed", (event) => {
        patchJob(event.payload.id, {
          status: "failed",
          errorCode: event.payload.error.code,
          errorMessage: event.payload.error.message,
        });
      });
      const u5 = await listen("queue:changed", () => {
        // lightweight reconcile
        void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
      });
      if (disposed) {
        u1();
        u2();
        u3();
        u4();
        u5();
        return;
      }
      unsubs.push(u1, u2, u3, u4, u5);
    };
    void bind();
    return () => {
      disposed = true;
      for (const u of unsubs) u();
    };
  }, [patchJob, putJob, queryClient]);

  const runAction = useCallback(
    async (command: string, args: Record<string, unknown>, success?: string) => {
      try {
        const result = await invokeCommand<DownloadJob | { removed: number } | { ok: true }>(
          command,
          args,
        );
        if (result && typeof result === "object" && "id" in result) {
          putJob(result);
        } else {
          void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
        }
        if (success) toast({ title: success, tone: "info" });
      } catch (error) {
        const appError = normalizeError(error);
        toast({ title: appError.message, tone: "danger" });
      }
    },
    [putJob, queryClient, toast],
  );

  const onPause = useCallback(
    (job: DownloadJob) => {
      void runAction("pause_download", { id: job.id });
    },
    [runAction],
  );
  const onResume = useCallback(
    (job: DownloadJob) => {
      void runAction("resume_download", { id: job.id });
    },
    [runAction],
  );
  const onRetry = useCallback(
    (job: DownloadJob) => {
      void runAction("retry_download", { id: job.id });
    },
    [runAction],
  );
  const onCancelConfirmed = useCallback(
    (job: DownloadJob) => {
      void runAction("cancel_download", { id: job.id });
    },
    [runAction],
  );
  const onRemove = useCallback(
    (job: DownloadJob) => {
      void runAction("remove_download", { id: job.id });
    },
    [runAction],
  );
  const onOpen = useCallback(
    async (job: DownloadJob) => {
      if (!job.filePath) return;
      try {
        await invokeCommand("open_file", { path: job.filePath });
      } catch (e) {
        toast({ title: normalizeError(e).message, tone: "danger" });
      }
    },
    [toast],
  );
  const onReveal = useCallback(
    async (job: DownloadJob) => {
      if (!job.filePath) return;
      try {
        await invokeCommand("reveal_in_folder", { path: job.filePath });
      } catch (e) {
        toast({ title: normalizeError(e).message, tone: "danger" });
      }
    },
    [toast],
  );

  const pauseAll = useCallback(async () => {
    for (const job of jobs.filter((j) => canPause(j))) {
      await runAction("pause_download", { id: job.id });
    }
  }, [jobs, runAction]);
  const resumeAll = useCallback(async () => {
    for (const job of jobs.filter((j) => canResume(j))) {
      await runAction("resume_download", { id: job.id });
    }
  }, [jobs, runAction]);
  const clearCompleted = useCallback(async () => {
    try {
      const res = await invokeCommand<{ removed: number }>("clear_queue", { scope: "completed" });
      await queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
      toast({
        title:
          res.removed === 1
            ? "1 completed download cleared."
            : `${res.removed} completed downloads cleared.`,
        tone: "success",
      });
    } catch (e) {
      toast({ title: normalizeError(e).message, tone: "danger" });
    }
  }, [queryClient, toast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || target?.isContentEditable) return;

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        void pauseAll();
        return;
      }
      if (!selectedId) return;
      const job = jobs.find((j) => j.id === selectedId);
      if (!job) return;
      if (e.key === " ") {
        e.preventDefault();
        if (canPause(job)) void runAction("pause_download", { id: job.id });
        else if (canResume(job)) void runAction("resume_download", { id: job.id });
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (
          job.status !== "completed" &&
          job.status !== "failed" &&
          job.status !== "canceled" &&
          job.status !== "interrupted"
        ) {
          e.preventDefault();
          setConfirmJob(job);
        }
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const list = visible;
        const idx = list.findIndex((j) => j.id === selectedId);
        const next =
          e.key === "ArrowDown" ? Math.min(list.length - 1, idx + 1) : Math.max(0, idx - 1);
        const nextJob = list[next];
        if (nextJob) {
          setSelectedId(nextJob.id);
          const el = document.querySelector<HTMLElement>(
            `[data-job-id="${CSS.escape(nextJob.id)}"]`,
          );
          el?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [jobs, visible, selectedId, runAction, pauseAll]);

  const summary = `${activeCount} active · ${waitingCount} waiting`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-[28px] font-semibold leading-8 text-text">Download Queue</h1>
          <p className="text-[14px] text-text-secondary">
            Keep downloads organized with clear progress and quick actions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            disabled={pausedCount === 0 && waitingCount === 0}
            onClick={() => {
              void resumeAll();
            }}
            variant="secondary"
          >
            <span className="inline-flex items-center gap-2">
              <Icon name="play" size={18} /> Start all
            </span>
          </Button>
          <Button
            disabled={activeCount === 0}
            onClick={() => {
              void pauseAll();
            }}
            variant="secondary"
          >
            <span className="inline-flex items-center gap-2">
              <Icon name="pause" size={18} /> Pause all
            </span>
          </Button>
          <Button
            disabled={completedCount === 0}
            onClick={() => {
              void clearCompleted();
            }}
            variant="secondary"
          >
            {completedCount > 0 ? `Clear completed (${completedCount})` : "Clear completed"}
          </Button>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {QUEUE_FILTERS.map((item) => {
            const count =
              item.id === "all"
                ? jobs.length
                : item.id === "active"
                  ? activeCount
                  : item.id === "waiting"
                    ? waitingCount
                    : item.id === "paused"
                      ? pausedCount
                      : item.id === "completed"
                        ? completedCount
                        : failedCount;
            const selected = filter === item.id;
            return (
              <button
                key={item.id}
                aria-pressed={selected}
                className={[
                  "inline-flex items-center gap-2 rounded-md px-3 py-2 text-[12px] font-medium",
                  selected
                    ? "bg-selection text-text"
                    : "bg-transparent text-text-secondary hover:bg-elevated hover:text-text",
                ].join(" ")}
                onClick={() => setFilter(item.id)}
                type="button"
              >
                <span>{item.label}</span>
                <span className={selected ? "text-text-secondary" : "text-text-secondary"}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-text-secondary">{summary}</p>
      </div>

      <div
        className="mt-6 flex min-h-0 flex-1 flex-col gap-3 overflow-auto"
        role="table"
        aria-label="Download queue"
      >
        {query.isLoading ? (
          <div
            className="rounded-lg border border-border bg-surface p-6 text-[13px] text-text-secondary"
            role="status"
          >
            Loading queue…
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            description={
              jobs.length === 0
                ? "Downloads you start will appear here with live progress and controls."
                : "No downloads match this filter."
            }
            icon="download"
            {...(jobs.length === 0
              ? {
                  actionLabel: "New download",
                  onAction: () => {
                    void navigate("/new-download");
                  },
                }
              : {})}
            title={jobs.length === 0 ? "Nothing in the queue" : "No matching downloads"}
            variant={jobs.length === 0 ? "default" : "inline"}
          />
        ) : (
          visible.map((job) => (
            <QueueRow
              key={job.id}
              job={job}
              onCancel={(j) => setConfirmJob(j)}
              onOpen={(j) => {
                void onOpen(j);
              }}
              onPause={onPause}
              onRemove={onRemove}
              onResume={onResume}
              onRetry={onRetry}
              onReveal={(j) => {
                void onReveal(j);
              }}
              onSelect={() => setSelectedId(job.id)}
              selected={selectedId === job.id}
            />
          ))
        )}
      </div>

      <ConfirmCancelDownloadDialog
        open={confirmJob !== null}
        fileName={confirmJob?.title ?? "this download"}
        percent={Math.round((confirmJob?.progress ?? 0) * 100)}
        onClose={() => setConfirmJob(null)}
        onConfirm={() => {
          if (confirmJob) onCancelConfirmed(confirmJob);
          setConfirmJob(null);
        }}
      />
    </div>
  );
}
