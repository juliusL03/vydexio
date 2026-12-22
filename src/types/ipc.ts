/**
 * Mirror of `docs/architecture/INTEGRATION_CONTRACTS.md` §2.
 *
 * If a field changes here, the contract file and the Rust structs must change
 * in the same commit (contract-change protocol §6).
 */

export type MediaKind = "video" | "audio";
export type MediaFileKind = MediaKind | "image" | "other";

export type DownloadStatus =
  | "waiting"
  | "active"
  | "pausing"
  | "paused"
  | "canceling"
  | "canceled"
  | "converting"
  | "completed"
  | "failed"
  | "interrupted";

export type ErrorCode =
  | "E_INVALID_URL"
  | "E_UNSUPPORTED_SCHEME"
  | "E_BLOCKED_HOST"
  | "E_DRM"
  | "E_AUTH_REQUIRED"
  | "E_GEO_BLOCKED"
  | "E_PAYWALL"
  | "E_NOT_FOUND"
  | "E_NO_FORMATS"
  | "E_NETWORK"
  | "E_TIMEOUT"
  | "E_RATE_LIMITED"
  | "E_PERMISSION"
  | "E_PATH_INVALID"
  | "E_DISK_FULL"
  | "E_IO"
  | "E_FFMPEG"
  | "E_CANCELED"
  | "E_ENGINE_UNAVAILABLE"
  | "E_ENGINE_CRASH"
  | "E_INTERNAL";

export interface AppError {
  code: ErrorCode;
  /** User-safe; already localizable. */
  message: string;
  /** Redacted, debug only. */
  detail?: string;
  retryable: boolean;
}

export type EngineStatus = "ready" | "unavailable";

export type Theme = "dark" | "light" | "system";

export interface Settings {
  theme: Theme;
  downloadFolder: string;
  concurrency: 1 | 2 | 3 | 4;
  defaultVideoQuality: "best" | "1080p" | "720p" | "ask";
  defaultAudioFormat: "m4a" | "mp3" | "opus" | "flac" | "ask";
  keepTempFiles: boolean;
  autoIndexLibrary: boolean;
  notifications: boolean;
  checkUpdates: boolean;
}

export interface StorageStats {
  downloadFolderBytes: number;
  libraryBytes: number;
  tempBytes: number;
  freeDiskBytes: number;
  fileCount: number;
}

export interface Entitlement {
  plan: "free" | "pro";
  status: "local" | "active" | "expired";
  features: { maxConcurrent: number; audioConversion: boolean; bulkActions: boolean };
}

export interface DownloadStats {
  total: number;
  completed: number;
  active: number;
}

export interface MediaFormat {
  id: string;
  label: string;
  container: string;
  width?: number;
  height?: number;
  fps?: number;
  bitrateKbps?: number;
  sizeBytes?: number;
  hasAudio: boolean;
  /** True when the size is derived, not reported. */
  estimateOnly: boolean;
}

export interface AudioTarget {
  id: string;
  label: string;
  container: string;
  codec: string;
  bitrateKbps?: number;
  note?: string;
}

export type AnalyzeResult =
  | {
      state: "ok";
      mediaKind: MediaKind;
      title: string;
      sourceSite: string;
      durationSec?: number;
      thumbnailUrl?: string;
      formats: MediaFormat[];
      audioTargets: AudioTarget[];
      canonicalUrl: string;
    }
  | { state: "restricted"; reason: "drm" | "auth" | "geo" | "paywall"; sourceSite?: string }
  | { state: "unavailable"; sourceSite?: string }
  | { state: "unsupported"; sourceSite?: string };

export interface DownloadJob {
  id: string;
  title: string;
  sourceUrl: string;
  sourceSite?: string;
  mediaKind: MediaKind;
  formatId?: string;
  qualityLabel?: string;
  container?: string;
  status: DownloadStatus;
  progress: number;
  speedBps?: number;
  etaSec?: number;
  downloadedBytes?: number;
  totalBytes?: number;
  filePath?: string;
  errorCode?: ErrorCode;
  errorMessage?: string;
  attempt: number;
  isResumable: boolean;
  createdAt: number;
  completedAt?: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  sourceUrl: string;
  sourceSite?: string;
  mediaKind: MediaKind;
  qualityLabel?: string;
  container?: string;
  filePath?: string;
  fileSizeBytes?: number;
  durationSec?: number;
  outcome: "completed" | "failed" | "canceled" | "restricted";
  errorCode?: ErrorCode;
  occurredAt: number;
}

export interface LibraryItem {
  id: string;
  path: string;
  title: string;
  mediaKind: MediaFileKind;
  container?: string;
  sizeBytes?: number;
  durationSec?: number;
  width?: number;
  height?: number;
  thumbnailPath?: string;
  addedAt: number;
  missing: boolean;
}

export interface Page<T> {
  items: T[];
  nextCursor?: string;
  total: number;
}

export interface BootstrapPayload {
  appVersion: string;
  engine: EngineStatus;
  settings: Settings;
  entitlement: Entitlement;
  queue: DownloadJob[];
  storage: StorageStats;
  stats: DownloadStats;
  firstRun: boolean;
}

export interface ListLibraryArgs {
  query?: string;
  kind?: MediaFileKind;
  sort?: "newest" | "oldest" | "largest" | "name";
  view?: "grid" | "list";
  cursor?: string;
  limit?: number;
}

export interface LibraryRefreshResult {
  scanned: number;
  missing: number;
}

export interface LibraryFooterStats {
  count: number;
  totalBytes: number;
}

export type PlaylistKind = "playlist" | "folder" | "jam";

export interface Playlist {
  id: string;
  name: string;
  kind: PlaylistKind;
  createdAt: number;
  updatedAt: number;
  itemCount: number;
}

export interface PlaylistItem {
  id: string;
  playlistId: string;
  libraryItemId: string;
  position: number;
  addedAt: number;
  title: string;
  path: string;
  mediaKind: MediaFileKind;
  container?: string;
  sizeBytes?: number;
  durationSec?: number;
  thumbnailPath?: string;
  missing: boolean;
}

export interface SettingsPatch {
  theme?: Theme;
  downloadFolder?: string;
  concurrency?: 1 | 2 | 3 | 4;
  defaultVideoQuality?: "best" | "1080p" | "720p" | "ask";
  defaultAudioFormat?: "m4a" | "mp3" | "opus" | "flac" | "ask";
  keepTempFiles?: boolean;
  autoIndexLibrary?: boolean;
  notifications?: boolean;
  checkUpdates?: boolean;
}

export interface AppInfo {
  version: string;
  os: string;
  arch: string;
}

export interface ClearTempResult {
  bytesFreed: number;
  removedEntries: number;
}

export interface ListHistoryArgs {
  query?: string;
  kind?: MediaKind;
  outcome?: "completed" | "failed" | "canceled" | "restricted";
  sort?: "newest" | "oldest" | "largest";
  cursor?: string;
  limit?: number;
}

export interface PathArgs {
  path: string;
}

export interface AnalyzeArgs {
  url: string;
}

export interface StartDownloadArgs {
  url: string;
  formatId?: string;
  mediaKind: MediaKind;
  outputName?: string;
  convertTo?: string;
}
