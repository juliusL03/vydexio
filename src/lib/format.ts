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
