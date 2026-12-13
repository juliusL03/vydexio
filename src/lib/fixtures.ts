import type { BootstrapPayload, LibraryItem, Settings, StorageStats } from "@/types/ipc";
import type { OverviewData } from "@/types/overview";

/**
 * Browser/dev fixtures. They are only used when `isTauri()` is false, so a
 * plain `pnpm dev` session (and component tests) can render every Overview
 * state without a Rust process. Pick a state with `?scenario=…` before the hash:
 *
 *   http://localhost:1420/?scenario=first-run#/
 *   http://localhost:1420/?scenario=empty#/
 *   http://localhost:1420/?scenario=engine-unavailable#/
 */

export type FixtureScenario = "normal" | "first-run" | "empty" | "engine-unavailable";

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
