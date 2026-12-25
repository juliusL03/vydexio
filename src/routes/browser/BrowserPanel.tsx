import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Button } from "@/components/ui/button/Button";
import { Icon } from "@/components/ui/icon/Icon";
import { Input } from "@/components/ui/input/Input";
import { useToast } from "@/components/ui/toast/toast-context";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { validateMediaUrl } from "@/lib/media-url";
import {
  getBrowserSessionRecord,
  getLastBrowserUrl,
  isLatestBrowserMount,
  nextBrowserMount,
  setBrowserSessionRecord,
  setLastBrowserUrl,
} from "./browser-session";
import { isDisplayableBrowserUrl } from "./browser-url";

const HOME_URL = "https://www.youtube.com";

type BrowserUrlEvent = { readonly url: string };

type BrowserPanelProps = {
  /** Sends the current browser URL to the existing New Download analysis flow. */
  readonly onAnalyze: (url: string) => void;
};

function makeSession(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `browser-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function browserBounds(element: HTMLElement | null) {
  if (!element) return { x: 0, y: 0, width: 0, height: 0 };
  const rect = element.getBoundingClientRect();
  // Clamp to the nearest scroll container so the native child webview never
  // paints over the shell header or status bar while the page is scrolled.
  let clip: DOMRect | null = null;
  let parent = element.parentElement;
  while (parent) {
    if (/(auto|scroll|hidden)/.test(getComputedStyle(parent).overflowY)) {
      clip = parent.getBoundingClientRect();
      break;
    }
    parent = parent.parentElement;
  }
  const x = clip ? Math.max(rect.left, clip.left) : rect.left;
  const y = clip ? Math.max(rect.top, clip.top) : rect.top;
  const right = clip ? Math.min(rect.right, clip.right) : rect.right;
  const bottom = clip ? Math.min(rect.bottom, clip.bottom) : rect.bottom;
  return {
    x,
    y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y),
    // Rust uses this to compensate for WebKit's DOM inset below the macOS title bar.
    innerHeight: typeof window === "undefined" ? 0 : window.innerHeight,
  };
}

/**
 * Embedded YouTube browser on `/browser`. A Tauri child webview is mounted over
 * the viewport container so YouTube is a real browsing context; the address bar
 * shows its current URL and hands that URL to New Download.
 *
 * In web/preview mode (no Tauri runtime) the same controls render with an
 * address field so the Analyze handoff can still be used.
 */
export function BrowserPanel({ onAnalyze }: BrowserPanelProps) {
  const { toast } = useToast();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const editingRef = useRef(false);
  const preserveOnUnmount = useRef(false);
  const [session] = useState(makeSession);

  const initialUrl = getLastBrowserUrl() ?? HOME_URL;
  const [currentUrl, setCurrentUrl] = useState<string>("");
  const [address, setAddress] = useState<string>(initialUrl);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const isDesktop = isTauri();

  const syncBounds = useCallback(() => {
    void invokeCommand<null>("browser_set_bounds", browserBounds(viewportRef.current)).catch(() => {
      /* app may be closing */
    });
  }, []);

  useEffect(() => {
    if (!isDesktop) return;

    const mountId = nextBrowserMount();
    const shouldResume = getBrowserSessionRecord()?.preserved === true;
    const fallbackUrl = getLastBrowserUrl() ?? HOME_URL;
    let disposed = false;
    let unlisten: (() => void) | null = null;

    const trackUrl = (url: string) => {
      if (!isDisplayableBrowserUrl(url)) return;
      setLastBrowserUrl(url);
      setCurrentUrl(url);
      if (!editingRef.current) setAddress(url);
    };

    const start = async () => {
      try {
        unlisten = await listen<BrowserUrlEvent>("browser://navigated", (event) => {
          trackUrl(event.payload.url);
        });
        if (disposed) {
          unlisten();
          return;
        }

        if (shouldResume) {
          const resumed = await invokeCommand<boolean>("browser_resume", {
            session,
            ...browserBounds(viewportRef.current),
          });
          if (disposed) return; // ownership moves to the next mount's resume
          if (resumed) {
            const current = await invokeCommand<string | null>("browser_get_url");
            if (disposed) return;
            if (current && isDisplayableBrowserUrl(current)) trackUrl(current);
            setBrowserSessionRecord({ session, preserved: false });
            setLoadError(null);
            setReady(true);
            syncBounds();
            return;
          }
        }

        await invokeCommand<null>("browser_open", {
          session,
          url: fallbackUrl,
          ...browserBounds(viewportRef.current),
        });
        if (disposed) {
          await invokeCommand<null>("browser_close", { session }).catch(() => {});
          return;
        }
        setBrowserSessionRecord({ session, preserved: false });
        setCurrentUrl(fallbackUrl);
        setAddress(fallbackUrl);
        setLoadError(null);
        setReady(true);
        syncBounds();
      } catch (error: unknown) {
        if (disposed) return;
        setReady(false);
        setLoadError(normalizeError(error).message);
        void invokeCommand<null>("browser_close", { session }).catch(() => {});
        toast({
          tone: "danger",
          title: "Could not open the browser",
          description: normalizeError(error).message,
        });
      }
    };

    void start();

    // YouTube is an SPA: in-page link clicks often don't fire a page-load event,
    // so poll the webview's main-frame URL to keep the address bar in sync.
    const poll = window.setInterval(() => {
      if (disposed || editingRef.current) return;
      void invokeCommand<string | null>("browser_get_url")
        .then((url) => {
          if (disposed || !url) return;
          trackUrl(url);
        })
        .catch(() => {});
    }, 1000);

    const observer = new ResizeObserver(syncBounds);
    if (viewportRef.current) observer.observe(viewportRef.current);
    window.addEventListener("resize", syncBounds);
    window.addEventListener("scroll", syncBounds, true);

    return () => {
      disposed = true;
      window.clearInterval(poll);
      unlisten?.();
      observer.disconnect();
      window.removeEventListener("resize", syncBounds);
      window.removeEventListener("scroll", syncBounds, true);
      if (!isLatestBrowserMount(mountId)) return;
      if (preserveOnUnmount.current) {
        // Hide the native view while on New Download, but keep its page and
        // playback state alive so returning to /browser needs no reload.
        void invokeCommand<null>("browser_set_bounds", {
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          innerHeight: typeof window === "undefined" ? 0 : window.innerHeight,
        }).catch(() => {});
      } else {
        setBrowserSessionRecord(null);
        void invokeCommand<null>("browser_close", { session }).catch(() => {});
      }
    };
  }, [isDesktop, session, syncBounds, toast]);

  const runBrowserCommand = useCallback(
    (command: string, title: string, payload: Record<string, unknown> = {}) => {
      void invokeCommand<null>(command, payload).catch((error: unknown) => {
        toast({
          tone: "danger",
          title,
          description: normalizeError(error).message,
        });
      });
    },
    [toast],
  );

  function navigateTo(raw: string) {
    const url = raw.trim();
    if (!url) return;
    const problem = validateMediaUrl(url);
    if (problem) {
      toast({ tone: "warning", title: problem });
      return;
    }
    if (!isDesktop) {
      setCurrentUrl(url);
      toast({ tone: "info", title: "Open the desktop app to browse this page." });
      return;
    }
    runBrowserCommand("browser_navigate", "Could not open that URL", { url });
  }

  function handleAddressSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigateTo(address);
  }

  const canControl = isDesktop && ready;
  const canSubmit = isDesktop ? ready : true;
  const analyzeUrl = isDesktop ? currentUrl : address.trim();
  const canAnalyze = canSubmit && analyzeUrl.length > 0 && validateMediaUrl(analyzeUrl) === null;

  return (
    <section
      aria-label="Browse YouTube"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-surface"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-1">
          <button
            aria-label="Back"
            className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-elevated hover:text-text disabled:opacity-40"
            disabled={!canControl}
            onClick={() => runBrowserCommand("browser_back", "Could not go back")}
            title="Back"
            type="button"
          >
            <Icon className="rotate-180" name="arrow" size={16} />
          </button>
          <button
            aria-label="Forward"
            className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-elevated hover:text-text disabled:opacity-40"
            disabled={!canControl}
            onClick={() => runBrowserCommand("browser_forward", "Could not go forward")}
            title="Forward"
            type="button"
          >
            <Icon name="arrow" size={16} />
          </button>
          <button
            aria-label="Reload"
            className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-elevated hover:text-text disabled:opacity-40"
            disabled={!canControl}
            onClick={() => runBrowserCommand("browser_reload", "Could not reload")}
            title="Reload"
            type="button"
          >
            <Icon name="refresh" size={16} />
          </button>
          <button
            aria-label="YouTube home"
            className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-elevated hover:text-text disabled:opacity-40"
            disabled={!canControl}
            onClick={() => navigateTo(HOME_URL)}
            title="YouTube home"
            type="button"
          >
            <Icon name="home" size={16} />
          </button>
        </div>

        <form
          className="flex min-w-[200px] flex-1 items-center gap-2"
          onSubmit={handleAddressSubmit}
        >
          <Input
            aria-label="Current page URL"
            className="min-w-0 flex-1"
            leadingIcon="link"
            onBlur={() => {
              editingRef.current = false;
              if (!isDesktop) return;
              void invokeCommand<string | null>("browser_get_url")
                .then((url) => {
                  if (url && isDisplayableBrowserUrl(url)) {
                    setCurrentUrl(url);
                    setAddress(url);
                  }
                })
                .catch(() => {});
            }}
            onChange={(event) => setAddress(event.target.value)}
            onFocus={() => {
              editingRef.current = true;
            }}
            placeholder="https://www.youtube.com/watch?..."
            spellCheck={false}
            value={address}
          />
          <Button disabled={!address.trim() || !canSubmit} type="submit" variant="secondary">
            Go
          </Button>
        </form>

        <Button
          disabled={!canAnalyze}
          iconLeft="download"
          onClick={() => {
            if (!analyzeUrl) return;
            if (isDesktop) {
              preserveOnUnmount.current = true;
              setBrowserSessionRecord({ session, preserved: true });
              setLastBrowserUrl(analyzeUrl);
            }
            onAnalyze(analyzeUrl);
          }}
        >
          Analyze
        </Button>
      </div>

      <div className="relative min-h-[320px] flex-1 w-full bg-background" ref={viewportRef}>
        <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
          <Icon className="text-text-secondary" name="link" size={24} />
          <p className="text-[13px] text-text-secondary">
            {!isDesktop
              ? "Browser preview"
              : ready
                ? "Browsing YouTube…"
                : loadError
                  ? "Could not open the browser"
                  : "Loading browser…"}
          </p>
          {!isDesktop && (
            <p className="max-w-[420px] text-[12px] text-text-secondary">
              In the desktop app, browse YouTube here and press Analyze to open the current link in
              New Download. You can also paste a link above now.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
