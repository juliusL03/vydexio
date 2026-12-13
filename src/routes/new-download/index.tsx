import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button/Button";
import { useToast } from "@/components/ui/toast/toast-context";
import { containerLabel, estimateAudioBytes, formatMediaSize } from "@/lib/format";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { validateMediaUrl } from "@/lib/media-url";
import { useBootstrap } from "@/providers/bootstrap-context";
import type { AnalyzeResult, DownloadJob, Settings, StartDownloadArgs } from "@/types/ipc";
import { AnalyzingPanel, FailurePanel, PageIntro } from "./AnalyzeStates";
import { FormatPicker } from "./FormatPicker";
import { SaveToDevice } from "./SaveToDevice";
import { SourceSummary } from "./SourceSummary";
import { UrlAnalyzer } from "./UrlAnalyzer";
import {
  defaultFormatFor,
  initialState,
  newDownloadReducer,
  outputFileName,
  selectedAudio,
  selectedFormat,
  submitBlocker,
  type NewDownloadState,
  type ReadyState,
} from "./reducer";

const DEFAULT_FOLDER = "~/Downloads/VYDEXIO";

const LEGAL_FOOTER =
  "Only save content you own or have permission to download. VYDEXIO does not bypass source restrictions.";

function estimatedSizeLabel(ready: ReadyState): string {
  if (ready.tab === "video") {
    const format = selectedFormat(ready);
    return formatMediaSize(format?.sizeBytes, format?.estimateOnly ?? true) ?? "Size varies";
  }
  const target = selectedAudio(ready);
  if (!target || target.id === "original") {
    return "Size varies";
  }
  return (
    formatMediaSize(estimateAudioBytes(ready.result.durationSec, target.bitrateKbps), true) ??
    "Size varies"
  );
}

function processingLabel(ready: ReadyState): string {
  if (ready.tab === "video") {
    return "Original file";
  }
  const target = selectedAudio(ready);
  if (!target || target.id === "original") {
    return "Original file";
  }
  return `${containerLabel(target.container) ?? target.container.toUpperCase()} conversion`;
}

/**
 * Polite announcement for each state change. The panels swap in place without
 * moving focus, so this is the only signal a screen reader gets when the
 * analysis finishes or fails.
 */
function stateAnnouncement(state: NewDownloadState): string {
  switch (state.phase) {
    case "idle":
      return "";
    case "analyzing":
      return "Analyzing your media link.";
    case "ready":
      return "Analysis complete. Choose a format, then start the download.";
    case "unsupported":
      return "This link is not supported.";
    case "unavailable":
      return "This media is unavailable.";
    case "restricted":
      return "This source restricts downloads.";
    case "error":
      return "The link could not be analyzed.";
  }
}

/**
 * `/new-download` — paste, analyze, choose a format, create the queue row.
 *
 * Analysis is cancellable by invalidating the request id: a reply that arrives
 * after Cancel (or after unmount) is ignored instead of re-opening a result.
 * Starting a download creates exactly one `waiting` job and navigates to it.
 */
export function NewDownloadPage() {
  const bootstrap = useBootstrap();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [state, dispatch] = useReducer(
    newDownloadReducer,
    searchParams.get("url") ?? "",
    initialState,
  );

  const requestRef = useRef(0);
  const submitRef = useRef(false);
  const autoAnalyzedRef = useRef(false);

  const bootstrapFolder = bootstrap?.data?.bootstrap.settings.downloadFolder;
  const [pickedFolder, setPickedFolder] = useState<string | null>(null);
  const folder = pickedFolder ?? bootstrapFolder ?? DEFAULT_FOLDER;
  const [changingFolder, setChangingFolder] = useState(false);

  const runAnalysis = useCallback((rawUrl: string) => {
    const url = rawUrl.trim();
    if (url.length === 0) {
      dispatch({ type: "input-error", message: "Paste a media link to analyze." });
      return;
    }
    // The scheme/credential check is UX only; Rust re-validates before any work.
    const problem = validateMediaUrl(url);
    if (problem) {
      dispatch({ type: "input-error", message: problem });
      return;
    }

    requestRef.current += 1;
    const requestId = requestRef.current;
    dispatch({ type: "analyze", requestId });
    void invokeCommand<AnalyzeResult>("analyze_url", { url })
      .then((result) => {
        dispatch({ type: "resolved", requestId, result });
      })
      .catch((error: unknown) => {
        dispatch({ type: "failed", requestId, error: normalizeError(error) });
      });
  }, []);

  const cancelAnalysis = useCallback(() => {
    requestRef.current += 1;
    dispatch({ type: "cancel" });
  }, []);

  // `?url=` from the Overview quick-paste analyzes once on mount.
  useEffect(() => {
    const candidate = searchParams.get("url");
    if (autoAnalyzedRef.current || !candidate) {
      return;
    }
    autoAnalyzedRef.current = true;
    runAnalysis(candidate);
  }, [runAnalysis, searchParams]);

  // Leaving the page invalidates any in-flight analysis.
  useEffect(
    () => () => {
      requestRef.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (state.phase !== "analyzing") {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        cancelAnalysis();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cancelAnalysis, state.phase]);

  async function changeLocation() {
    setChangingFolder(true);
    try {
      const next = await invokeCommand<Settings>("choose_download_folder");
      setPickedFolder(next.downloadFolder);
    } catch (error: unknown) {
      toast({
        tone: "danger",
        title: "Could not change the download folder",
        description: normalizeError(error).message,
      });
    } finally {
      setChangingFolder(false);
    }
  }

  function submitDownload() {
    if (!state.ready || submitRef.current) {
      return;
    }
    if (submitBlocker(state.ready) !== null) {
      return;
    }

    const ready = state.ready;
    const format = selectedFormat(ready);
    const audio = selectedAudio(ready);
    submitRef.current = true;
    dispatch({ type: "submit" });

    const args: StartDownloadArgs = {
      url: ready.result.canonicalUrl || state.url.trim(),
      mediaKind: ready.tab,
      outputName: outputFileName(ready),
      ...(ready.tab === "video" && format ? { formatId: format.id } : {}),
      ...(ready.tab === "audio" && audio && audio.id !== "original"
        ? { convertTo: audio.container }
        : {}),
    };

    void invokeCommand<DownloadJob>("start_download", { ...args })
      .then((job) => {
        submitRef.current = false;
        void navigate(`/queue?job=${encodeURIComponent(job.id)}`);
      })
      .catch((error: unknown) => {
        submitRef.current = false;
        const normalized = normalizeError(error);
        dispatch({ type: "submit-failed", message: normalized.message });
        toast({
          tone: "danger",
          title: "Could not start the download",
          description: normalized.message,
        });
      });
  }

  let body: ReactNode;
  if (state.phase === "analyzing") {
    body = <AnalyzingPanel onCancel={cancelAnalysis} />;
  } else if (state.failure) {
    body = (
      <FailurePanel
        error={state.failure.error}
        kind={state.failure.kind}
        onOverview={() => {
          void navigate("/");
        }}
        onReset={() => {
          dispatch({ type: "reset" });
        }}
        onRetry={() => {
          runAnalysis(state.url);
        }}
        reason={state.failure.reason}
      />
    );
  } else if (state.phase === "ready" && state.ready) {
    const { ready } = state;
    const blocker = submitBlocker(ready);
    body = (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PageIntro
            description="Review the available media and choose how to save it."
            title="Ready when you are."
          />
          <Button
            onClick={() => {
              dispatch({ type: "reset" });
            }}
            variant="secondary"
          >
            Analyze another link
          </Button>
        </div>

        <SourceSummary reference={defaultFormatFor(ready.result.formats)} result={ready.result} />

        <div className="flex flex-col gap-4 min-[1280px]:flex-row min-[1280px]:items-start">
          <FormatPicker
            onSelectAudio={(targetId) => {
              dispatch({ type: "select-audio", targetId });
            }}
            onSelectFormat={(formatId) => {
              dispatch({ type: "select-format", formatId });
            }}
            onTab={(tab) => {
              dispatch({ type: "tab", tab });
            }}
            ready={ready}
          />
          <SaveToDevice
            blocker={blocker}
            canSubmit={blocker === null}
            changingFolder={changingFolder}
            estimatedSize={estimatedSizeLabel(ready)}
            fileName={outputFileName(ready)}
            folderPath={folder}
            onCancel={() => {
              dispatch({ type: "reset" });
            }}
            onChangeLocation={() => {
              void changeLocation();
            }}
            onSubmit={submitDownload}
            processing={processingLabel(ready)}
            submitError={ready.submitError}
            submitting={ready.submitting}
          />
        </div>

        <p className="text-caption text-text-secondary">{LEGAL_FOOTER}</p>
      </div>
    );
  } else {
    body = (
      <UrlAnalyzer
        error={state.inputError}
        onAnalyze={runAnalysis}
        onValueChange={(url) => {
          dispatch({ type: "edit", url });
        }}
        value={state.url}
      />
    );
  }

  return (
    <>
      <p aria-live="polite" className="sr-only" role="status">
        {stateAnnouncement(state)}
      </p>
      {body}
    </>
  );
}
