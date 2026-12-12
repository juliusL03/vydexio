import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";

type MediaCardStatusTone = "success" | "error" | "secondary";

const STATUS_TONES: Readonly<Record<MediaCardStatusTone, string>> = {
  success: "text-success",
  error: "text-error",
  secondary: "text-text-secondary",
};

type MediaCardProps = {
  /** Usually a `<MediaThumb className="h-33 w-full" … />` at the card width. */
  readonly thumbnail: ReactNode;
  readonly title: string;
  /** "MP4 · 1080p · 248 MB" — the compact technical line. */
  readonly meta: string;
  readonly date: string;
  /** Bottom-right state line; defaults to the designed "Local file". */
  readonly status?: string;
  readonly statusTone?: MediaCardStatusTone;
  /** `FileActionsMenu` trigger; hidden until hover/focus. */
  readonly actions?: ReactNode;
  /** Wraps the thumbnail in an accessible open button. */
  readonly onOpen?: (() => void) | undefined;
  readonly className?: string;
};

/**
 * Library grid card from `3:3369`: `Surface`, 1px `Border`, 12px radius, 12px
 * padding, 10px vertical gap. The preview is a 132px-tall `MediaThumb` with an
 * 8px radius; title is 13px/500 with a 20px menu slot, meta 11px `Secondary`,
 * date 11px `Secondary` and the "Local file" marker 10px `Success`.
 *
 * The menu is revealed on hover/focus (page spec) rather than always visible
 * as in the static frame; keyboard focus within the card reveals it too.
 */
export function MediaCard({
  thumbnail,
  title,
  meta,
  date,
  status = "Local file",
  statusTone = "success",
  actions,
  onOpen,
  className,
}: MediaCardProps) {
  return (
    <article
      className={cx(
        "group flex flex-col gap-2.5 overflow-clip rounded-lg border border-border bg-surface p-3",
        className,
      )}
    >
      {onOpen ? (
        <button
          aria-label={`Open ${title}`}
          className="block w-full overflow-clip rounded-md text-left"
          onClick={onOpen}
          type="button"
        >
          {thumbnail}
        </button>
      ) : (
        thumbnail
      )}

      <div className="flex items-start gap-4 overflow-clip">
        <h3 className="min-w-0 flex-1 truncate text-label font-medium text-text">{title}</h3>
        {actions && (
          <div className="shrink-0 opacity-0 transition-opacity duration-[120ms] group-focus-within:opacity-100 group-hover:opacity-100">
            {actions}
          </div>
        )}
      </div>

      <p className="truncate text-overline text-text-secondary">{meta}</p>

      <div className="flex items-start gap-4 text-overline">
        <span className="min-w-0 flex-1 truncate text-text-secondary">{date}</span>
        <span className={cx("shrink-0 whitespace-nowrap text-micro", STATUS_TONES[statusTone])}>
          {status}
        </span>
      </div>
    </article>
  );
}
