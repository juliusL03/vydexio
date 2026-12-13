import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { detectWindowPlatform } from "@/components/shell/platform";
import { Button } from "@/components/ui/button/Button";
import { Icon } from "@/components/ui/icon/Icon";
import { Input } from "@/components/ui/input/Input";
import { useToast } from "@/components/ui/toast/toast-context";
import { validateMediaUrl } from "@/lib/media-url";

const ERROR_ID = "quick-download-error";

type QuickDownloadCardProps = {
  readonly onAnalyze: (url: string) => void;
  /** Engine unavailable; blocks paste and analyze. */
  readonly disabled?: boolean;
  readonly disabledReason?: string;
  /** Returning from New Download re-fills the field. */
  readonly initialValue?: string;
};

/**
 * `3:1236` — `Surface` card, 12px radius, 24px padding, 16px gaps. Captures a
 * URL and hands it to New Download; it never analyzes or downloads itself.
 */
export function QuickDownloadCard({
  onAnalyze,
  disabled = false,
  disabledReason,
  initialValue = "",
}: QuickDownloadCardProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const shortcut = detectWindowPlatform() === "macos" ? "⌘ + V to paste" : "Ctrl + V to paste";
  const trimmed = value.trim();

  const readClipboard = useCallback(async () => {
    if (disabled) {
      return;
    }
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error("Clipboard unavailable");
      }
      const text = await navigator.clipboard.readText();
      setValue(text);
      setError(null);
      inputRef.current?.focus();
    } catch {
      toast({
        tone: "warning",
        title: "Clipboard permission denied",
        description: "Paste the link manually with the field above.",
      });
    }
  }, [disabled, toast]);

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
      void readClipboard();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [readClipboard]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || trimmed.length === 0) {
      return;
    }
    const problem = validateMediaUrl(trimmed);
    if (problem) {
      setError(problem);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    onAnalyze(trimmed);
  }

  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Icon className="text-text-secondary" name="link" size={20} />
          <h2 className="text-body-lg font-semibold text-text">Start with a link</h2>
        </div>
        <span className="hidden text-caption text-text-secondary sm:block">{shortcut}</span>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 md:flex-row">
          <Input
            aria-describedby={error ? ERROR_ID : undefined}
            aria-label="Media URL"
            className="flex-1"
            disabled={disabled}
            error={error !== null}
            onChange={(event) => {
              setValue(event.target.value);
              if (error) {
                setError(null);
              }
            }}
            placeholder="Paste a media URL here..."
            ref={inputRef}
            spellCheck={false}
            value={value}
          />
          <div className="flex gap-2">
            <Button
              className="w-full md:w-[88px]"
              disabled={disabled}
              onClick={() => {
                void readClipboard();
              }}
              variant="secondary"
            >
              Paste
            </Button>
            <Button
              className="w-full md:w-[152px]"
              disabled={disabled || trimmed.length === 0}
              type="submit"
            >
              Analyze Link
            </Button>
          </div>
        </div>

        {error && (
          <p className="text-caption text-error" id={ERROR_ID} role="alert">
            {error}
          </p>
        )}
        {!error && disabled && disabledReason && (
          <p className="text-caption text-error">{disabledReason}</p>
        )}
      </div>

      <p className="flex items-center gap-2 text-caption text-text-secondary">
        <Icon className="shrink-0 text-text-secondary" name="shield" size={16} />
        <span>
          Direct MP4, WebM, MP3 &amp; more · Only download media you own or have permission to save.
        </span>
      </p>
    </form>
  );
}
