import type {
  AnalyzeResult,
  AppError,
  AudioTarget,
  BootstrapPayload,
  DownloadJob,
  ErrorCode,
  HistoryEntry,
  LibraryItem,
  ListHistoryArgs,
  MediaFormat,
  Page,
  Settings,
  StartDownloadArgs,
  StorageStats,
} from "@/types/ipc";
import type { OverviewData } from "@/types/overview";

/**
 * Browser/dev fixtures. They are only used when `isTauri()` is false, so a
 * plain `pnpm dev` session (and component tests) can render every Overview and
 * New Download state without a Rust process.
 *
 * Pick an Overview state with `?scenario=…` and an analysis result with
 * `?analyze=…` before the hash:
 *
 *   http://localhost:1420/?scenario=first-run#/
 *   http://localhost:1420/?analyze=audio#/new-download
 *   http://localhost:1420/?analyze=slow#/new-download
 */

export type FixtureScenario = "normal" | "first-run" | "empty" | "engine-unavailable";

export type AnalyzeScenario =
  "video" | "audio" | "restricted" | "unavailable" | "unsupported" | "error" | "slow";

const SETTINGS: Settings = {
  theme: "dark",
  downloadFolder: "~/Downloads/VYDEXIO",
  concurrency: 2,
  defaultVideoQuality: "ask",
  defaultAudioFormat: "ask",
  keepTempFiles: false,
  autoIndexLibrary: true,
  notifications: true,
  checkUpdates: true,
};

const EMPTY_STORAGE: StorageStats = {
  downloadFolderBytes: 0,
  libraryBytes: 0,
  tempBytes: 0,
  freeDiskBytes: 256_000_000_000,
  fileCount: 0,
};

const FULL_STORAGE: StorageStats = {
  downloadFolderBytes: 18_400_000_000,
  libraryBytes: 18_400_000_000,
  tempBytes: 0,
  freeDiskBytes: 237_600_000_000,
  fileCount: 128,
};

const RECENTS: LibraryItem[] = [
  {
    id: "recent-alpine",
    path: "~/Downloads/VYDEXIO/Alpine escape — Official film.mp4",
    title: "Alpine escape — Official film.mp4",
    mediaKind: "video",
    container: "mp4",
    sizeBytes: 248_000_000,
    width: 1920,
    height: 1080,
    addedAt: Date.now() - 2 * 60 * 60 * 1000,
    missing: false,
  },
  {
    id: "recent-sound",
    path: "~/Downloads/VYDEXIO/Designing with sound.mp3",
    title: "Designing with sound.mp3",
    mediaKind: "audio",
    container: "mp3",
    sizeBytes: 18_600_000,
    addedAt: Date.now() - 3 * 60 * 60 * 1000,
    missing: false,
  },
  {
    id: "recent-ocean",
    path: "~/Downloads/VYDEXIO/Ocean currents — Field notes.webm",
    title: "Ocean currents — Field notes.webm",
    mediaKind: "video",
    container: "webm",
    sizeBytes: 124_000_000,
    width: 1280,
    height: 720,
    addedAt: Date.now() - 26 * 60 * 60 * 1000,
    missing: false,
  },
];

const EXAMPLE_HOST = "media.example.org";
const EXAMPLE_VIDEO_URL = "https://media.example.org/alpine-escape.mp4";
const EXAMPLE_AUDIO_URL = "https://media.example.org/designing-with-sound.mp3";

const VIDEO_FORMATS: MediaFormat[] = [
  {
    id: "v-2160",
    label: "2160p · MP4 · H.264",
    container: "mp4",
    width: 3840,
    height: 2160,
    fps: 30,
    bitrateKbps: 18_000,
    sizeBytes: 1_420_000_000,
    hasAudio: true,
    estimateOnly: true,
  },
  {
    id: "v-1080",
    label: "1080p · MP4 · H.264",
    container: "mp4",
    width: 1920,
    height: 1080,
    fps: 30,
    bitrateKbps: 8_000,
    sizeBytes: 248_000_000,
    hasAudio: true,
    estimateOnly: false,
  },
  {
    id: "v-1080-webm",
    label: "1080p · WebM · VP9",
    container: "webm",
    width: 1920,
    height: 1080,
    fps: 30,
    bitrateKbps: 6_800,
    sizeBytes: 205_000_000,
    hasAudio: true,
    estimateOnly: true,
  },
  {
    id: "v-1080-noaudio",
    label: "1080p · MP4 · H.264",
    container: "mp4",
    width: 1920,
    height: 1080,
    fps: 30,
    bitrateKbps: 7_400,
    sizeBytes: 236_000_000,
    hasAudio: false,
    estimateOnly: false,
  },
  {
    id: "v-720",
    label: "720p · MP4 · H.264",
    container: "mp4",
    width: 1280,
    height: 720,
    fps: 30,
    bitrateKbps: 4_500,
    sizeBytes: 118_000_000,
    hasAudio: true,
    estimateOnly: true,
  },
];

const AUDIO_TARGETS: AudioTarget[] = [
  {
    id: "original",
    label: "Original audio · AAC · 128 kbps",
    container: "m4a",
    codec: "AAC",
    bitrateKbps: 128,
  },
  {
    id: "m4a-256",
    label: "M4A · 256 kbps · compressed",
    container: "m4a",
    codec: "AAC",
    bitrateKbps: 256,
    note: "Re-encodes the original audio.",
  },
  {
    id: "mp3-320",
    label: "MP3 · 320 kbps · compressed",
    container: "mp3",
    codec: "MP3",
    bitrateKbps: 320,
    note: "Lossy → lossy re-encode.",
  },
  {
    id: "opus-160",
    label: "Opus · 160 kbps · compressed",
    container: "opus",
    codec: "Opus",
    bitrateKbps: 160,
    note: "Lossy → lossy re-encode.",
  },
  {
    id: "flac",
    label: "FLAC · lossless",
    container: "flac",
    codec: "FLAC",
    note: "Lossless conversion creates a larger file.",
  },
];

/** Error thrown by fixtures; carries the same shape `normalizeError` expects. */
export class FixtureCommandError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean;

  constructor(error: AppError) {
    super(error.message);
    this.name = "FixtureCommandError";
    this.code = error.code;
    this.retryable = error.retryable;
  }
}

function payload(overrides: Partial<BootstrapPayload>): BootstrapPayload {
  return {
    appVersion: "0.1.0",
    engine: "ready",
    settings: SETTINGS,
    entitlement: {
      plan: "free",
      status: "local",
      features: { maxConcurrent: 2, audioConversion: false, bulkActions: false },
    },
    queue: [],
    storage: FULL_STORAGE,
    stats: { total: 128, completed: 124, active: 2 },
    firstRun: false,
    ...overrides,
  };
}

export function createFixtureOverview(scenario: FixtureScenario = "normal"): OverviewData {
  switch (scenario) {
    case "first-run":
      return {
        bootstrap: payload({
          storage: EMPTY_STORAGE,
          stats: { total: 0, completed: 0, active: 0 },
          firstRun: true,
        }),
        recents: [],
      };
    case "empty":
      return {
        bootstrap: payload({
          storage: { ...FULL_STORAGE, downloadFolderBytes: 8_200_000_000, libraryBytes: 0 },
          stats: { total: 12, completed: 10, active: 0 },
        }),
        recents: [],
      };
    case "engine-unavailable":
      return {
        bootstrap: payload({ engine: "unavailable" }),
        recents: RECENTS,
      };
    case "normal":
    default:
      return { bootstrap: payload({}), recents: RECENTS };
  }
}

export function fixtureScenario(): FixtureScenario {
  if (typeof window === "undefined") {
    return "normal";
  }
  const value = new URLSearchParams(window.location.search).get("scenario");
  if (value === "first-run" || value === "empty" || value === "engine-unavailable") {
    return value;
  }
  return "normal";
}

export function fixtureAnalyzeScenario(): AnalyzeScenario {
  if (typeof window === "undefined") {
    return "video";
  }
  const value = new URLSearchParams(window.location.search).get("analyze");
  if (
    value === "audio" ||
    value === "restricted" ||
    value === "unavailable" ||
    value === "unsupported" ||
    value === "error" ||
    value === "slow"
  ) {
    return value;
  }
  return "video";
}

function analyzeDelay(scenario: AnalyzeScenario): number {
  const override = new URLSearchParams(window.location.search).get("analyzeDelay");
  if (override !== null) {
    const parsed = Number(override);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  if (import.meta.env.MODE === "test") {
    return 0;
  }
  return scenario === "slow" ? 2_500 : 250;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return EXAMPLE_HOST;
  }
}

function canonicalOf(url: string, fallback: string): string {
  try {
    return new URL(url).toString();
  } catch {
    return fallback;
  }
}

function videoResult(url: string): AnalyzeResult {
  return {
    state: "ok",
    mediaKind: "video",
    title: "Alpine escape — Official film",
    sourceSite: hostOf(url),
    durationSec: 272,
    formats: VIDEO_FORMATS,
    audioTargets: AUDIO_TARGETS,
    canonicalUrl: canonicalOf(url, EXAMPLE_VIDEO_URL),
  };
}

function audioResult(url: string): AnalyzeResult {
  return {
    state: "ok",
    mediaKind: "audio",
    title: "Designing with sound",
    sourceSite: hostOf(url),
    durationSec: 213,
    formats: [],
    audioTargets: AUDIO_TARGETS,
    canonicalUrl: canonicalOf(url, EXAMPLE_AUDIO_URL),
  };
}

/**
 * Deterministic analysis. In the browser the delay mirrors a real probe (and
 * `?analyze=slow` exercises cancellation); tests run with zero delay.
 */
export async function fixtureAnalyze(url: string): Promise<AnalyzeResult> {
  const scenario = fixtureAnalyzeScenario();
  const delay = analyzeDelay(scenario);
  if (delay > 0) {
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  switch (scenario) {
    case "restricted":
      return { state: "restricted", reason: "drm", sourceSite: hostOf(url) };
    case "unavailable":
      return { state: "unavailable", sourceSite: hostOf(url) };
    case "unsupported":
      return { state: "unsupported", sourceSite: hostOf(url) };
    case "error":
      throw new FixtureCommandError({
        code: "E_NETWORK",
        message: "The link could not be reached. Check your connection and try again.",
        retryable: true,
      });
    case "audio":
      return audioResult(url);
    case "slow":
    case "video":
    default:
      return videoResult(url);
  }
}

let fixtureDownloads: DownloadJob[] = [];
let fixtureSequence = 0;

let fixtureHistoryEntries: HistoryEntry[] = [
  {
    id: "h-1",
    title: "Alpine escape — Official film",
    sourceUrl: "https://media.example.org/alpine-escape.mp4",
    sourceSite: "media.example.org",
    mediaKind: "video",
    qualityLabel: "1080p · MP4",
    container: "mp4",
    filePath: "~/Downloads/VYDEXIO/Alpine escape — Official film.mp4",
    fileSizeBytes: 248_000_000,
    durationSec: 214,
    outcome: "completed",
    occurredAt: Date.now() - 1000 * 60 * 15,
  },
  {
    id: "h-2",
    title: "Designing with sound",
    sourceUrl: "https://media.example.org/designing-with-sound.mp3",
    sourceSite: "media.example.org",
    mediaKind: "audio",
    qualityLabel: "MP3 · 320 kbps",
    container: "mp3",
    filePath: "~/Downloads/VYDEXIO/Designing with sound.mp3",
    fileSizeBytes: 10_900_000,
    durationSec: 272,
    outcome: "completed",
    occurredAt: Date.now() - 1000 * 60 * 60 * 3,
  },
  {
    id: "h-3",
    title: "Night drive — Timelapse",
    sourceUrl: "https://media.example.org/night-drive.mp4",
    sourceSite: "media.example.org",
    mediaKind: "video",
    qualityLabel: "1080p · MP4",
    container: "mp4",
    outcome: "failed",
    errorCode: "E_NETWORK",
    occurredAt: Date.now() - 1000 * 60 * 60 * 26,
  },
  {
    id: "h-4",
    title: "Ocean currents — Field notes",
    sourceUrl: "https://media.example.org/ocean.webm",
    sourceSite: "media.example.org",
    mediaKind: "video",
    qualityLabel: "720p · WebM",
    container: "webm",
    outcome: "canceled",
    occurredAt: Date.now() - 1000 * 60 * 60 * 48,
  },
  {
    id: "h-5",
    title: "Restricted lecture",
    sourceUrl: "https://media.example.org/restricted",
    sourceSite: "media.example.org",
    mediaKind: "video",
    outcome: "restricted",
    errorCode: "E_AUTH_REQUIRED",
    occurredAt: Date.now() - 1000 * 60 * 60 * 72,
  },
];

/** Clears fixture queue state between tests. */
export function resetFixtures(): void {
  fixtureDownloads = [];
  fixtureSequence = 0;
}

const QUEUE_FIXTURES: DownloadJob[] = [
  {
    id: "q-active",
    title: "Alpine escape — Official film.mp4",
    sourceUrl: EXAMPLE_VIDEO_URL,
    sourceSite: EXAMPLE_HOST,
    mediaKind: "video",
    formatId: "v-1080",
    qualityLabel: "1080p · MP4",
    container: "mp4",
    status: "active",
    progress: 0.64,
    speedBps: 7_340_032,
    etaSec: 52,
    downloadedBytes: 158_720_000,
    totalBytes: 248_000_000,
    attempt: 1,
    isResumable: true,
    createdAt: Date.now() - 60_000,
  },
  {
    id: "q-waiting",
    title: "Ocean currents — Field notes.webm",
    sourceUrl: "https://media.example.org/ocean.webm",
    sourceSite: EXAMPLE_HOST,
    mediaKind: "video",
    qualityLabel: "720p · WebM",
    container: "webm",
    status: "waiting",
    progress: 0,
    attempt: 1,
    isResumable: true,
    createdAt: Date.now() - 50_000,
  },
  {
    id: "q-paused",
    title: "Designing with sound.mp3",
    sourceUrl: EXAMPLE_AUDIO_URL,
    sourceSite: EXAMPLE_HOST,
    mediaKind: "audio",
    qualityLabel: "MP3 · 320 kbps",
    container: "mp3",
    status: "paused",
    progress: 0.31,
    downloadedBytes: 5_766_000,
    totalBytes: 18_600_000,
    attempt: 1,
    isResumable: true,
    createdAt: Date.now() - 40_000,
  },
  {
    id: "q-failed",
    title: "Night drive — Timelapse.mp4",
    sourceUrl: "https://media.example.org/night-drive.mp4",
    sourceSite: EXAMPLE_HOST,
    mediaKind: "video",
    qualityLabel: "1080p · MP4",
    container: "mp4",
    status: "failed",
    progress: 0.12,
    downloadedBytes: 29_760_000,
    totalBytes: 248_000_000,
    errorCode: "E_NETWORK",
    errorMessage: "Connection reset. Check your network and retry.",
    attempt: 2,
    isResumable: true,
    createdAt: Date.now() - 30_000,
  },
  {
    id: "q-completed",
    title: "City walk — B-roll.mp4",
    sourceUrl: "https://media.example.org/city-walk.mp4",
    sourceSite: EXAMPLE_HOST,
    mediaKind: "video",
    qualityLabel: "1080p · MP4",
    container: "mp4",
    status: "completed",
    progress: 1,
    downloadedBytes: 92_000_000,
    totalBytes: 92_000_000,
    filePath: "~/Downloads/VYDEXIO/City walk — B-roll.mp4",
    attempt: 1,
    isResumable: false,
    createdAt: Date.now() - 20_000,
    completedAt: Date.now() - 10_000,
  },
];

function ensureQueueFixtures() {
  if (fixtureDownloads.length === 0 && fixtureSequence === 0) {
    fixtureDownloads = [...QUEUE_FIXTURES];
    fixtureSequence = QUEUE_FIXTURES.length;
  }
}

export function fixtureQueue(): DownloadJob[] {
  ensureQueueFixtures();
  return [...fixtureDownloads];
}

/** Mirrors `start_download`: inserts a `waiting` row, no transfer. */
export function fixtureStartDownload(args: StartDownloadArgs): DownloadJob {
  fixtureSequence += 1;
  const fallbackExtension = args.mediaKind === "audio" ? "m4a" : "mp4";
  const outputName =
    args.outputName?.trim() || `Fixture download ${fixtureSequence}.${fallbackExtension}`;
  const dot = outputName.lastIndexOf(".");
  const title = dot > 0 ? outputName.slice(0, dot) : outputName;
  const container = dot > 0 ? outputName.slice(dot + 1).toLowerCase() : fallbackExtension;

  const job: DownloadJob = {
    id: `fixture-job-${fixtureSequence}`,
    title,
    sourceUrl: args.url,
    sourceSite: hostOf(args.url),
    mediaKind: args.mediaKind,
    ...(args.formatId ? { formatId: args.formatId } : {}),
    container,
    status: "waiting",
    progress: 0,
    attempt: 1,
    isResumable: true,
    createdAt: Date.now(),
  };

  fixtureDownloads = [job, ...fixtureDownloads];
  return job;
}

function updateFixtureJob(
  id: string,
  patch: Partial<Record<keyof DownloadJob, unknown>>,
): DownloadJob {
  const index = fixtureDownloads.findIndex((job) => job.id === id);
  if (index < 0)
    throw new FixtureCommandError({
      code: "E_NOT_FOUND",
      message: "That download no longer exists.",
      retryable: false,
    });
  const base = { ...fixtureDownloads[index] } as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete base[k];
    else base[k] = v;
  }
  const updated = base as unknown as DownloadJob;
  fixtureDownloads = fixtureDownloads.map((job) => (job.id === id ? updated : job));
  return updated;
}

export function fixturePauseDownload(id: string): DownloadJob {
  const job = fixtureQueue().find((item) => item.id === id);
  if (!job)
    throw new FixtureCommandError({
      code: "E_NOT_FOUND",
      message: "That download no longer exists.",
      retryable: false,
    });
  if (job.status === "paused") return job;
  return updateFixtureJob(id, { status: "paused", speedBps: undefined, etaSec: undefined });
}

export function fixtureResumeDownload(id: string): DownloadJob {
  const job = fixtureQueue().find((item) => item.id === id);
  if (!job)
    throw new FixtureCommandError({
      code: "E_NOT_FOUND",
      message: "That download no longer exists.",
      retryable: false,
    });
  if (job.status !== "paused" && job.status !== "interrupted" && job.status !== "failed")
    return job;
  const restart = !job.isResumable || job.status === "failed";
  return updateFixtureJob(id, {
    status: "waiting",
    progress: restart ? 0 : job.progress,
    downloadedBytes: restart ? undefined : job.downloadedBytes,
    speedBps: undefined,
    etaSec: undefined,
    errorCode: undefined,
    errorMessage: undefined,
    attempt: restart ? job.attempt + 1 : job.attempt,
  });
}

export function fixtureRetryDownload(id: string): DownloadJob {
  const job = fixtureQueue().find((item) => item.id === id);
  if (!job)
    throw new FixtureCommandError({
      code: "E_NOT_FOUND",
      message: "That download no longer exists.",
      retryable: false,
    });
  return updateFixtureJob(id, {
    status: "waiting",
    progress: 0,
    downloadedBytes: undefined,
    speedBps: undefined,
    etaSec: undefined,
    errorCode: undefined,
    errorMessage: undefined,
    attempt: job.attempt + 1,
    completedAt: undefined,
  });
}

export function fixtureCancelDownload(id: string): DownloadJob {
  return updateFixtureJob(id, {
    status: "canceled",
    speedBps: undefined,
    etaSec: undefined,
    isResumable: false,
  });
}

export function fixtureClearQueue(scope: "completed" | "all_terminal"): { removed: number } {
  ensureQueueFixtures();
  const terminal = new Set(["completed", "failed", "canceled", "interrupted"]);
  const before = fixtureDownloads.length;
  fixtureDownloads = fixtureDownloads.filter((job) => {
    if (scope === "completed") return job.status !== "completed";
    return !terminal.has(job.status);
  });
  return { removed: before - fixtureDownloads.length };
}

export function fixtureRemoveDownload(id: string): { ok: true } {
  ensureQueueFixtures();
  fixtureDownloads = fixtureDownloads.filter(
    (job) =>
      !(job.id === id && ["completed", "failed", "canceled", "interrupted"].includes(job.status)),
  );
  return { ok: true };
}

export function fixtureChooseFolder(settings: Settings): Settings {
  return { ...settings };
}

export function fixtureHistory(args: ListHistoryArgs = {}): Page<HistoryEntry> {
  const query = args.query?.trim().toLowerCase();
  let items = [...fixtureHistoryEntries];
  if (args.kind) items = items.filter((i) => i.mediaKind === args.kind);
  if (args.outcome) items = items.filter((i) => i.outcome === args.outcome);
  if (query) {
    items = items.filter(
      (i) =>
        i.title.toLowerCase().includes(query) ||
        (i.sourceSite ?? "").toLowerCase().includes(query) ||
        (i.filePath ?? "").toLowerCase().includes(query),
    );
  }
  if (args.sort === "oldest")
    items.sort((a, b) => a.occurredAt - b.occurredAt || a.id.localeCompare(b.id));
  else if (args.sort === "largest")
    items.sort(
      (a, b) => (b.fileSizeBytes ?? -1) - (a.fileSizeBytes ?? -1) || b.occurredAt - a.occurredAt,
    );
  else items.sort((a, b) => b.occurredAt - a.occurredAt || b.id.localeCompare(a.id));

  const limit = args.limit ?? 50;
  const page = items.slice(0, limit);
  const result: Page<HistoryEntry> = { items: page, total: items.length };
  if (items.length > limit) result.nextCursor = "next";
  return result;
}

export function fixtureRemoveHistoryEntry(id: string): { ok: true } {
  fixtureHistoryEntries = fixtureHistoryEntries.filter((item) => item.id !== id);
  return { ok: true };
}

export function fixtureClearHistory(): { removed: number } {
  const removed = fixtureHistoryEntries.length;
  fixtureHistoryEntries = [];
  return { removed };
}
