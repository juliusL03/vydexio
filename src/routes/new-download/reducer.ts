import { validateMediaUrl } from "@/lib/media-url";
import type { AnalyzeResult, AppError, AudioTarget, MediaFormat, MediaKind } from "@/types/ipc";

/**
 * State machine for `/new-download`. Pure on purpose: the route owns IPC,
 * navigation and clipboard, and every branch here is unit-tested.
 *
 * `requestId` is the cancellation guard. A `resolved`/`failed` action is only
 * applied when it carries the id of the request that is still current, so a
 * late engine reply after Cancel (or unmount) is dropped instead of re-opening
 * the result panel.
 */

export type OkResult = Extract<AnalyzeResult, { state: "ok" }>;
export type RestrictReason = Extract<AnalyzeResult, { state: "restricted" }>["reason"];

export type FailureKind = "restricted" | "unavailable" | "unsupported" | "error";
export type AnalyzePhase = "idle" | "analyzing" | "ready" | FailureKind;

export type AnalyzeFailure = {
  readonly kind: FailureKind;
  readonly reason?: RestrictReason;
  readonly error?: AppError;
};

export type ReadyState = {
  readonly result: OkResult;
  readonly tab: MediaKind;
  readonly selectedFormatId: string | null;
  readonly selectedAudioId: string | null;
  readonly submitting: boolean;
  readonly submitError: string | null;
};

export type NewDownloadState = {
  readonly url: string;
  readonly inputError: string | null;
  readonly phase: AnalyzePhase;
  readonly requestId: number;
  readonly ready: ReadyState | null;
  readonly failure: AnalyzeFailure | null;
};

export type NewDownloadAction =
  | { readonly type: "edit"; readonly url: string }
  | { readonly type: "input-error"; readonly message: string }
  | { readonly type: "analyze"; readonly requestId: number }
  | { readonly type: "resolved"; readonly requestId: number; readonly result: AnalyzeResult }
  | { readonly type: "failed"; readonly requestId: number; readonly error: AppError }
  | { readonly type: "cancel" }
  | { readonly type: "reset" }
  | { readonly type: "tab"; readonly tab: MediaKind }
  | { readonly type: "select-format"; readonly formatId: string }
  | { readonly type: "select-audio"; readonly targetId: string }
  | { readonly type: "submit" }
  | { readonly type: "submit-failed"; readonly message: string };

export function initialState(url = ""): NewDownloadState {
  return {
    url,
    inputError: null,
    phase: "idle",
    requestId: 0,
    ready: null,
    failure: null,
  };
}

function formatRank(format: MediaFormat): number {
  return (format.height ?? 0) * 10_000 + (format.bitrateKbps ?? 0);
}

/** Best ≤1080p format that keeps audio; falls back rather than returning none. */
export function recommendedFormatId(formats: readonly MediaFormat[]): string | null {
  if (formats.length === 0) {
    return null;
  }
  const withAudio = formats.filter((format) => format.hasAudio);
  const audioPool = withAudio.length > 0 ? withAudio : [...formats];
  const hdPool = audioPool.filter((format) => (format.height ?? 0) <= 1080);
  const pool = hdPool.length > 0 ? hdPool : audioPool;
  return pool.reduce((best, format) => (formatRank(format) > formatRank(best) ? format : best)).id;
}

/** Best-first ordering for the visible list (does not mutate the result). */
export function sortFormats(formats: readonly MediaFormat[]): MediaFormat[] {
  return [...formats].sort((a, b) => formatRank(b) - formatRank(a));
}

export function defaultFormatFor(formats: readonly MediaFormat[]): MediaFormat | undefined {
  const id = recommendedFormatId(formats);
  return formats.find((format) => format.id === id) ?? formats[0];
}

export function defaultAudioFor(targets: readonly AudioTarget[]): AudioTarget | undefined {
  return targets.find((target) => target.id === "original") ?? targets[0];
}

export function selectedFormat(ready: ReadyState): MediaFormat | undefined {
  if (ready.selectedFormatId === null) {
    return undefined;
  }
  return ready.result.formats.find((format) => format.id === ready.selectedFormatId);
}

export function selectedAudio(ready: ReadyState): AudioTarget | undefined {
  if (ready.selectedAudioId === null) {
    return undefined;
  }
  return ready.result.audioTargets.find((target) => target.id === ready.selectedAudioId);
}

/** Why Download is disabled, or `null` when the selection is valid. */
export function submitBlocker(ready: ReadyState): string | null {
  if (ready.submitting) {
    return "Your download is starting.";
  }
  if (ready.tab === "video") {
    if (ready.selectedFormatId === null) {
      return "Choose a video format to continue.";
    }
    if (!selectedFormat(ready)) {
      return "That format is no longer available. Choose another.";
    }
    return null;
  }
  if (ready.selectedAudioId === null) {
    return "Choose an audio format to continue.";
  }
  if (!selectedAudio(ready)) {
    return "That audio format is no longer available. Choose another.";
  }
  return null;
}

/** Filesystem extension from a URL path, mirroring the Rust sanitizer. */
export function extensionFromUrl(url: string): string | undefined {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return undefined;
  }
  const last = path.split("/").filter(Boolean).pop() ?? "";
  const dot = last.lastIndexOf(".");
  if (dot <= 0 || dot === last.length - 1) {
    return undefined;
  }
  const extension = last.slice(dot + 1).toLowerCase();
  return /^[a-z0-9]{1,8}$/.test(extension) ? extension : undefined;
}

/** Extension of the chosen target, falling back to the analyzed URL. */
export function outputExtension(ready: ReadyState): string {
  const chosen = ready.tab === "video" ? selectedFormat(ready) : selectedAudio(ready);
  if (chosen?.container) {
    return chosen.container.toLowerCase();
  }
  return extensionFromUrl(ready.result.canonicalUrl) ?? (ready.tab === "audio" ? "m4a" : "mp4");
}

/** `<title>.<extension>` shown in the save footer and sent to `start_download`. */
export function outputFileName(ready: ReadyState): string {
  const title = ready.result.title.trim() || "Untitled download";
  return `${title}.${outputExtension(ready)}`;
}

export function failureFromResult(result: AnalyzeResult): AnalyzeFailure | null {
  switch (result.state) {
    case "restricted":
      return { kind: "restricted", reason: result.reason };
    case "unavailable":
      return { kind: "unavailable" };
    case "unsupported":
      return { kind: "unsupported" };
    case "ok":
      return null;
  }
}

function readyFromResult(result: OkResult): ReadyState {
  const tab: MediaKind =
    result.mediaKind === "audio" && result.audioTargets.length > 0
      ? "audio"
      : result.formats.length > 0
        ? "video"
        : "audio";
  return {
    result,
    tab,
    selectedFormatId: recommendedFormatId(result.formats),
    selectedAudioId: defaultAudioFor(result.audioTargets)?.id ?? null,
    submitting: false,
    submitError: null,
  };
}

export function newDownloadReducer(
  state: NewDownloadState,
  action: NewDownloadAction,
): NewDownloadState {
  switch (action.type) {
    case "edit":
      return { ...state, url: action.url, inputError: null };

    case "input-error":
      return { ...state, inputError: action.message };

    case "analyze": {
      if (state.url.trim().length === 0) {
        return { ...state, inputError: "Paste a media link to analyze." };
      }
      const problem = validateMediaUrl(state.url);
      if (problem) {
        return { ...state, inputError: problem };
      }
      return {
        ...state,
        phase: "analyzing",
        requestId: action.requestId,
        inputError: null,
        ready: null,
        failure: null,
      };
    }

    case "resolved": {
      if (state.phase !== "analyzing" || action.requestId !== state.requestId) {
        return state;
      }
      const failure = failureFromResult(action.result);
      if (failure) {
        return { ...state, phase: failure.kind, ready: null, failure };
      }
      if (action.result.state !== "ok") {
        return state;
      }
      if (action.result.formats.length === 0 && action.result.audioTargets.length === 0) {
        const empty: AnalyzeFailure = { kind: "unsupported" };
        return { ...state, phase: "unsupported", ready: null, failure: empty };
      }
      return {
        ...state,
        phase: "ready",
        ready: readyFromResult(action.result),
        failure: null,
      };
    }

    case "failed": {
      if (state.phase !== "analyzing" || action.requestId !== state.requestId) {
        return state;
      }
      return {
        ...state,
        phase: "error",
        ready: null,
        failure: { kind: "error", error: action.error },
      };
    }

    case "cancel":
    case "reset":
      return { ...state, phase: "idle", ready: null, failure: null, inputError: null };

    case "tab": {
      if (!state.ready) {
        return state;
      }
      const { ready } = state;
      if (action.tab === "video" && ready.result.formats.length === 0) {
        return state;
      }
      if (action.tab === "audio" && ready.result.audioTargets.length === 0) {
        return state;
      }
      return {
        ...state,
        ready: {
          ...ready,
          tab: action.tab,
          selectedFormatId:
            action.tab === "video"
              ? (defaultFormatFor(ready.result.formats)?.id ?? null)
              : ready.selectedFormatId,
          selectedAudioId:
            action.tab === "audio"
              ? (defaultAudioFor(ready.result.audioTargets)?.id ?? null)
              : ready.selectedAudioId,
          submitError: null,
        },
      };
    }

    case "select-format": {
      if (!state.ready) {
        return state;
      }
      return {
        ...state,
        ready: { ...state.ready, selectedFormatId: action.formatId, submitError: null },
      };
    }

    case "select-audio": {
      if (!state.ready) {
        return state;
      }
      return {
        ...state,
        ready: { ...state.ready, selectedAudioId: action.targetId, submitError: null },
      };
    }

    case "submit": {
      if (!state.ready || submitBlocker(state.ready) !== null) {
        return state;
      }
      return { ...state, ready: { ...state.ready, submitting: true, submitError: null } };
    }

    case "submit-failed": {
      if (!state.ready) {
        return state;
      }
      return {
        ...state,
        ready: { ...state.ready, submitting: false, submitError: action.message },
      };
    }
  }
}
