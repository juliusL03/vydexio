import { useCallback, useEffect, useRef, type FormEvent } from "react";
import { Button } from "@/components/ui/button/Button";
import { Icon, type IconName } from "@/components/ui/icon/Icon";
import { Input } from "@/components/ui/input/Input";
import { useToast } from "@/components/ui/toast/toast-context";

const ERROR_ID = "new-download-url-error";

const SUPPORT_CARDS: ReadonlyArray<{ icon: IconName; title: string; body: string }> = [
  { icon: "play", title: "Video", body: "Direct MP4, WebM and source formats" },
  { icon: "music", title: "Audio", body: "Direct MP3, WAV and original audio" },
  { icon: "shield", title: "Permission first", body: "Only media you are allowed to save" },
];

type UrlAnalyzerProps = {
  readonly value: string;
  readonly error: string | null;
  readonly onValueChange: (url: string) => void;
  readonly onAnalyze: (url: string) => void;
};

/**
 * `3:1348` idle state: introduction, the direct-link card (`3:1522`) and the
 * three supported-type cards (`3:1540`). Paste reads the clipboard; analysis
 * itself belongs to the route.
 */
export function UrlAnalyzer({ value, error, onValueChange, onAnalyze }: UrlAnalyzerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const trimmed = value.trim();

  const readClipboard = useCallback(async () => {
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error("Clipboard unavailable");
      }
      const text = await navigator.clipboard.readText();
      onValueChange(text);
      inputRef.current?.focus();
    } catch {
      toast({
        tone: "warning",
        title: "Clipboard permission denied",
        description: "Paste the link manually with the field above.",
      });
    }
  }, [onValueChange, toast]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "v") {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
      void readClipboard();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [readClipboard]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onAnalyze(trimmed);
  }

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-h2 font-semibold text-text">One link. All your options.</h2>
        <p className="text-body text-text-secondary">
          Inspect the media before saving it to your device.
        </p>
      </div>

      <form
        className="flex flex-col gap-6 rounded-lg border border-border bg-surface p-6"
        noValidate
        onSubmit={handleSubmit}
      >
        <Icon className="text-text-secondary" name="link" size={32} />
        <h3 className="text-h3 font-semibold text-text">What would you like to download?</h3>

        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-2 md:flex-row">
            <Input
              aria-describedby={error ? ERROR_ID : undefined}
              aria-invalid={error !== null}
              aria-label="Media URL"
              autoComplete="off"
              className="flex-1"
              error={error !== null}
              onChange={(event) => {
                onValueChange(event.target.value);
              }}
              placeholder="Paste a media URL here..."
              ref={inputRef}
              spellCheck={false}
              value={value}
            />
            <div className="flex gap-2">
              <Button
                className="w-full md:w-[88px]"
                onClick={() => {
                  void readClipboard();
                }}
                variant="secondary"
              >
                Paste
              </Button>
              <Button className="w-full md:w-[144px]" disabled={trimmed.length === 0} type="submit">
                Analyze
              </Button>
            </div>
          </div>
          {error && (
            <p className="text-caption text-error" id={ERROR_ID} role="alert">
              {error}
            </p>
          )}
        </div>

        <p className="text-caption text-text-secondary">
          Example: https://media.example.org/alpine-escape.mp4
        </p>

        <div className="flex gap-4">
          <Icon className="mt-0.5 shrink-0 text-text-secondary" name="shield" size={20} />
          <div className="text-label text-text-secondary">
            <p>We inspect direct media URLs and sources that explicitly allow downloads.</p>
            <p>DRM-protected, sign-in required, and restricted sources are not supported.</p>
          </div>
        </div>
      </form>

      <div className="grid gap-4 md:grid-cols-3">
        {SUPPORT_CARDS.map((card) => (
          <div
            className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6"
            key={card.title}
          >
            <Icon className="text-text-secondary" name={card.icon} size={24} />
            <h3 className="text-body-lg font-semibold text-text">{card.title}</h3>
            <p className="text-caption text-text-secondary">{card.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
