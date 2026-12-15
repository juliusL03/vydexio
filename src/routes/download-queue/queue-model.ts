import type { DownloadJob, DownloadStatus } from "@/types/ipc";

export type QueueFilter = "all" | "active" | "waiting" | "paused" | "completed" | "failed";

export const QUEUE_FILTERS: readonly { id: QueueFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "paused", label: "Paused" },
  { id: "waiting", label: "Waiting" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" },
];

const STATUS_ORDER: Record<DownloadStatus, number> = {
  active: 0,
  pausing: 1,
  converting: 2,
  waiting: 3,
  paused: 4,
  interrupted: 5,
  failed: 6,
  completed: 7,
  canceled: 8,
  canceling: 9,
};

export function sortQueue(jobs: DownloadJob[]): DownloadJob[] {
  return [...jobs].sort((a, b) => {
    const status = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
    if (status !== 0) return status;
    return b.createdAt - a.createdAt;
  });
}

export function filterQueue(jobs: DownloadJob[], filter: QueueFilter): DownloadJob[] {
  if (filter === "all") return jobs;
  if (filter === "active")
    return jobs.filter(
      (j) => j.status === "active" || j.status === "converting" || j.status === "pausing",
    );
  return jobs.filter((j) => j.status === filter);
}

export function countByFilter(jobs: DownloadJob[], filter: QueueFilter): number {
  return filterQueue(jobs, filter).length;
}

export function isTerminal(status: DownloadStatus): boolean {
  return (
    status === "completed" ||
    status === "failed" ||
    status === "canceled" ||
    status === "interrupted"
  );
}

export function canPause(job: DownloadJob): boolean {
  return job.status === "active";
}
export function canResume(job: DownloadJob): boolean {
  return job.status === "paused" || job.status === "interrupted";
}
export function canCancel(job: DownloadJob): boolean {
  return !isTerminal(job.status);
}
export function canRetry(job: DownloadJob): boolean {
  return job.status === "failed" || job.status === "canceled" || job.status === "interrupted";
}

export function primaryActionLabel(job: DownloadJob): string {
  switch (job.status) {
    case "active":
    case "converting":
      return "Pause";
    case "pausing":
      return "Pausing…";
    case "paused":
    case "interrupted":
      return job.isResumable ? "Resume" : "Restart";
    case "failed":
    case "canceled":
      return "Retry";
    case "completed":
      return "Open";
    case "waiting":
      return "Cancel";
    default:
      return "Open";
  }
}

export function statusLabel(status: DownloadStatus): string {
  switch (status) {
    case "active":
      return "Downloading";
    case "waiting":
      return "Waiting";
    case "pausing":
      return "Pausing";
    case "paused":
      return "Paused";
    case "canceling":
      return "Canceling";
    case "canceled":
      return "Canceled";
    case "converting":
      return "Converting";
    case "completed":
      return "Completed";
    case "failed":
      return "Failed";
    case "interrupted":
      return "Interrupted";
    default:
      return status;
  }
}

export function badgeStatus(
  status: DownloadStatus,
): "downloading" | "completed" | "paused" | "failed" | "waiting" | "coming-soon" {
  switch (status) {
    case "active":
    case "converting":
    case "pausing":
    case "canceling":
      return "downloading";
    case "completed":
      return "completed";
    case "paused":
    case "interrupted":
      return "paused";
    case "failed":
    case "canceled":
      return "failed";
    case "waiting":
    default:
      return "waiting";
  }
}

export function progressState(status: DownloadStatus): "active" | "paused" | "completed" {
  if (status === "completed") return "completed";
  if (
    status === "paused" ||
    status === "interrupted" ||
    status === "failed" ||
    status === "canceled"
  )
    return "paused";
  return "active";
}

import { formatBytes as formatBytesExact } from "@/lib/format";

export function formatBytes(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return "—";
  return formatBytesExact(bytes);
}

export function formatSpeed(bps: number | undefined): string {
  if (!bps || bps <= 0) return "—";
  return `${formatBytes(bps)}/s`;
}

export function formatEta(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m <= 0) return `${r}s`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h <= 0) return `${m}m ${String(r).padStart(2, "0")}s`;
  return `${h}h ${String(mm).padStart(2, "0")}m`;
}

export function metaLine(job: DownloadJob): string {
  const parts: string[] = [];
  if (job.sourceSite) parts.push(job.sourceSite);
  if (job.qualityLabel) parts.push(job.qualityLabel);
  else if (job.container) parts.push(job.container.toUpperCase());
  const size = job.totalBytes ? formatBytes(job.totalBytes) : undefined;
  if (size) parts.push(size);
  return parts.join(" · ");
}

export function percentLabel(job: DownloadJob): string {
  if (job.totalBytes === undefined || job.totalBytes === null) {
    if (job.status === "active" || job.status === "converting") return "Working…";
    return "—";
  }
  return `${Math.round(Math.max(0, Math.min(1, job.progress)) * 100)}%`;
}

export function jobToProgressValue(job: DownloadJob): number {
  return Math.max(0, Math.min(1, job.progress)) * 100;
}
