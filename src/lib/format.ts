import type { LibraryItem } from "@/types/ipc";

const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/** Decimal units, matching the Figma copy (`18.4 GB`). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 B";
  }
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1000)), BYTE_UNITS.length - 1);
  const value = bytes / 1000 ** exponent;
  const digits = exponent === 0 || value >= 100 ? 0 : 1;
  return `${value.toFixed(digits).replace(/\.0$/, "")} ${BYTE_UNITS[exponent]}`;
}

/** `~/Downloads/VYDEXIO` for display; keeps other paths untouched. */
export function abbreviateHome(path: string): string {
  return path.replace(/^\/(?:Users|home)\/[^/]+/, "~");
}

/**
 * `04:32`, or `1:02:03` once past an hour. Returns `undefined` when the source
 * did not report a duration, so callers omit the segment instead of showing
 * `00:00`.
 */
export function formatDuration(seconds: number | undefined): string | undefined {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return undefined;
  }
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (value: number) => value.toString().padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}

/**
 * Media size label. Estimated sizes carry a leading `~` and never render as
 * exact (page spec §E). `undefined` when the size is unknown.
 */
export function formatMediaSize(
  bytes: number | undefined,
  estimateOnly: boolean,
): string | undefined {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
    return undefined;
  }
  const label = formatBytes(bytes);
  return estimateOnly ? `~${label}` : label;
}

/**
 * Derives an audio file size from the duration and target bitrate. Lossless
 * targets have no bitrate, so they report no estimate rather than a guess.
 */
export function estimateAudioBytes(
  durationSec: number | undefined,
  bitrateKbps: number | undefined,
): number | undefined {
  if (durationSec === undefined || bitrateKbps === undefined || bitrateKbps <= 0) {
    return undefined;
  }
  return (durationSec * bitrateKbps * 1000) / 8;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatAddedAt(addedAt: number, now = Date.now()): string {
  const date = new Date(addedAt);
  const today = new Date(now);
  if (sameDay(date, today)) {
    const time = date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return `Today, ${time}`;
  }
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, yesterday)) {
    return "Yesterday";
  }
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

const CONTAINER_LABELS: Readonly<Record<string, string>> = {
  mp4: "MP4",
  webm: "WebM",
  mp3: "MP3",
  m4a: "M4A",
  opus: "OPUS",
  flac: "FLAC",
};

export function containerLabel(container: string | undefined): string | undefined {
  if (!container) {
    return undefined;
  }
  return CONTAINER_LABELS[container.toLowerCase()] ?? container.toUpperCase();
}

function resolutionLabel(item: LibraryItem): string | undefined {
  if (!item.width || !item.height) {
    return undefined;
  }
  return `${Math.min(item.width, item.height)}p`;
}

/** `MP4 · 1080p · 248 MB · Today, 10:42` */
export function libraryMeta(item: LibraryItem, now = Date.now()): string {
  return [
    containerLabel(item.container),
    resolutionLabel(item),
    item.sizeBytes === undefined ? undefined : formatBytes(item.sizeBytes),
    formatAddedAt(item.addedAt, now),
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}
