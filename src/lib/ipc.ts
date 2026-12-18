import { isTauri, invoke } from "@tauri-apps/api/core";
import {
  FixtureCommandError,
  createFixtureOverview,
  fixtureAnalyze,
  fixtureCancelDownload,
  fixtureChooseFolder,
  fixtureClearHistory,
  fixtureClearQueue,
  fixtureHistory,
  fixtureRemoveDownload,
  fixtureRemoveHistoryEntry,
  fixturePauseDownload,
  fixtureQueue,
  fixtureResumeDownload,
  fixtureRetryDownload,
  fixtureScenario,
  fixtureStartDownload,
} from "@/lib/fixtures";
import type {
  AnalyzeArgs,
  AppError,
  AppInfo,
  ClearTempResult,
  Entitlement,
  LibraryFooterStats,
  LibraryItem,
  LibraryRefreshResult,
  ListLibraryArgs,
  Page,
  SettingsPatch,
  StartDownloadArgs,
} from "@/types/ipc";

/**
 * The only place the UI talks to Tauri. Every command payload wraps its
 * argument object under `args` (the single-argument rule in
 * `docs/IMPLEMENTATION_RULES.md`).
 *
 * Outside Tauri the same calls resolve against deterministic fixtures so the
 * browser dev server and jsdom tests exercise real component code.
 */
export async function invokeCommand<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  if (isTauri()) {
    return invoke<T>(command, args === undefined ? undefined : { args });
  }
  if (command === "analyze_url") {
    const request = (args ?? {}) as unknown as AnalyzeArgs;
    return (await fixtureAnalyze(request.url)) as T;
  }
  return fixtureInvoke<T>(command, args);
}

export function normalizeError(error: unknown): AppError {
  if (typeof error === "object" && error !== null) {
    const candidate = error as Partial<AppError>;
    if (typeof candidate.code === "string" && typeof candidate.message === "string") {
      return {
        code: candidate.code,
        message: candidate.message,
        ...(candidate.detail === undefined ? {} : { detail: candidate.detail }),
        retryable: candidate.retryable ?? true,
      };
    }
  }
  return {
    code: "E_INTERNAL",
    message: "Something went wrong while talking to the local workspace.",
    retryable: true,
  };
}

function fixtureInvoke<T>(command: string, args?: Record<string, unknown>): T {
  const overview = createFixtureOverview(fixtureScenario());

  switch (command) {
    case "app_bootstrap":
      return overview.bootstrap as T;
    case "list_library": {
      const request = (args ?? {}) as ListLibraryArgs;
      let items = [...overview.recents];
      if (request.query) {
        const q = request.query.toLowerCase();
        items = items.filter((item) => item.title.toLowerCase().includes(q));
      }
      if (request.kind) {
        items = items.filter((item) => item.mediaKind === request.kind);
      }
      if (request.sort === "oldest") items.sort((a, b) => a.addedAt - b.addedAt);
      else if (request.sort === "largest")
        items.sort((a, b) => (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0));
      else if (request.sort === "name") items.sort((a, b) => a.title.localeCompare(b.title));
      else items.sort((a, b) => b.addedAt - a.addedAt);
      const limit = request.limit ?? 50;
      const page: Page<LibraryItem> = {
        items: items.slice(0, limit),
        total: items.length,
      };
      return page as T;
    }
    case "library_refresh":
      return { scanned: overview.recents.length, missing: 0 } satisfies LibraryRefreshResult as T;
    case "library_stats": {
      const visible = overview.recents.filter((i) => !i.missing);
      return {
        count: visible.length,
        totalBytes: visible.reduce((n, i) => n + (i.sizeBytes ?? 0), 0),
      } satisfies LibraryFooterStats as T;
    }
    case "remove_library_item":
    case "delete_library_file":
      return { ok: true } as T;
    case "list_history":
      return fixtureHistory(args ?? {}) as T;
    case "remove_history_entry":
      return fixtureRemoveHistoryEntry(String((args as { id?: string })?.id ?? "")) as T;
    case "clear_history":
      return fixtureClearHistory() as T;
    case "start_download":
      return fixtureStartDownload((args ?? {}) as unknown as StartDownloadArgs) as T;
    case "pause_download":
      return fixturePauseDownload(String((args as { id?: string })?.id ?? "")) as T;
    case "resume_download":
      return fixtureResumeDownload(String((args as { id?: string })?.id ?? "")) as T;
    case "retry_download":
      return fixtureRetryDownload(String((args as { id?: string })?.id ?? "")) as T;
    case "cancel_download":
      return fixtureCancelDownload(String((args as { id?: string })?.id ?? "")) as T;
    case "clear_queue":
      return fixtureClearQueue(
        (args as { scope?: "completed" | "all_terminal" })?.scope ?? "completed",
      ) as T;
    case "remove_download":
      return fixtureRemoveDownload(String((args as { id?: string })?.id ?? "")) as T;
    case "list_queue":
      return fixtureQueue() as T;
    case "choose_download_folder":
      return fixtureChooseFolder(overview.bootstrap.settings) as T;
    case "get_settings":
      return overview.bootstrap.settings as T;
    case "update_settings": {
      const patch = ((args ?? {}) as { patch?: SettingsPatch }).patch ?? {};
      return { ...overview.bootstrap.settings, ...patch } as T;
    }
    case "clear_temp_files":
      return { bytesFreed: 0, removedEntries: 0 } satisfies ClearTempResult as T;
    case "get_app_info":
      return { version: "0.1.0", os: "macos", arch: "aarch64" } satisfies AppInfo as T;
    case "get_entitlement":
      return overview.bootstrap.entitlement satisfies Entitlement as T;
    case "get_storage_stats":
      return overview.bootstrap.storage as T;
    case "open_file":
    case "reveal_in_folder":
      return { ok: true } as T;
    default:
      throw new FixtureCommandError({
        code: "E_ENGINE_UNAVAILABLE",
        message: "That action is not available in the browser preview.",
        retryable: false,
      });
  }
}
