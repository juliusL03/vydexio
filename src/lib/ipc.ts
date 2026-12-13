import { isTauri, invoke } from "@tauri-apps/api/core";
import { createFixtureOverview, fixtureScenario } from "@/lib/fixtures";
import type { AppError, LibraryItem, ListLibraryArgs, Page, Settings } from "@/types/ipc";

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

class FixtureCommandError extends Error {
  readonly code = "E_ENGINE_UNAVAILABLE" as const;
  readonly retryable = false;

  constructor(message: string) {
    super(message);
    this.name = "FixtureCommandError";
  }
}

function fixtureInvoke<T>(command: string, args?: Record<string, unknown>): T {
  const overview = createFixtureOverview(fixtureScenario());

  switch (command) {
    case "app_bootstrap":
      return overview.bootstrap as T;
    case "list_library": {
      const request = (args ?? {}) as ListLibraryArgs;
      const items = request.query
        ? overview.recents.filter((item) =>
            item.title.toLowerCase().includes(request.query?.toLowerCase() ?? ""),
          )
        : overview.recents;
      const limit = request.limit ?? 50;
      const page: Page<LibraryItem> = {
        items: items.slice(0, limit),
        total: items.length,
      };
      return page as T;
    }
    case "get_settings":
      return overview.bootstrap.settings as T;
    case "get_storage_stats":
      return overview.bootstrap.storage as T;
    case "update_settings": {
      const patch = (args ?? {}) as Partial<Settings>;
      return { ...overview.bootstrap.settings, ...patch } as T;
    }
    case "open_file":
    case "reveal_in_folder":
      return { ok: true } as T;
    default:
      throw new FixtureCommandError("That action is not available in the browser preview.");
  }
}
