import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { Icon, type IconName } from "@/components/ui/icon/Icon";

export type MediaKind = "video" | "audio" | "image" | "document";

const KIND_ICONS: Readonly<Record<MediaKind, IconName>> = {
  video: "play",
  audio: "music",
  image: "file",
  document: "file",
};

type MediaThumbProps = {
  readonly kind?: MediaKind;
  /** Local file URL or cached thumbnail path. Rendered with `object-cover`. */
  readonly src?: string | undefined;
  /** Accessible name; omit when the thumb is purely decorative. */
  readonly label?: string | undefined;
  /** Duration chip in the bottom-right corner, e.g. `04:12`. */
  readonly duration?: string | undefined;
  /** Dims the artwork and shows a warning glyph. Actions should be disabled too. */
  readonly missing?: boolean;
  /**
   * `fill` lets the caller set the box (card preview 132px tall, row preview
   * 64×44). `video` is 16:9 and `square` is 1:1 for generic grids.
   */
  readonly ratio?: "fill" | "video" | "square";
  readonly iconSize?: 16 | 18 | 20 | 24 | 32 | 40;
  readonly className?: string;
  /** Extra overlay content (play affordance, live badge, …). */
  readonly children?: ReactNode;
};

/**
 * Media preview box: the `#29394A` thumb fill measured at `3:3370` (card) and
 * `3:9298` (row), 8px radius. Video placeholders show `play`, audio `music` and
 * documents `file` until a cached still/artwork exists; `missing` swaps in a
 * warning glyph. The duration chip is inferred (not in the library frames).
 */
export function MediaThumb({
  kind = "video",
  src,
  label,
  duration,
  missing = false,
  ratio = "fill",
  iconSize = 24,
  className,
  children,
}: MediaThumbProps) {
  const ratioClass =
    ratio === "video"
      ? "aspect-video w-full"
      : ratio === "square"
        ? "aspect-square w-full"
        : "size-full";

  return (
    <div
      aria-label={label ? (missing ? `${label} (missing)` : label) : undefined}
      className={cx(
        "relative flex items-center justify-center overflow-clip rounded-md bg-thumb text-text-secondary",
        ratioClass,
        className,
      )}
      role={label ? "img" : undefined}
    >
      {src ? (
        <img alt="" className="size-full object-cover" src={src} />
      ) : (
        <Icon name={missing ? "warning" : KIND_ICONS[kind]} size={iconSize} />
      )}

      {src && missing && (
        <span className="absolute inset-0 flex items-center justify-center bg-background/70">
          <Icon className="text-warning" name="warning" size={iconSize} />
        </span>
      )}

      {duration && (
        <span className="absolute right-1 bottom-1 rounded-sm bg-background/80 px-1 text-micro text-text">
          {duration}
        </span>
      )}

      {children}
    </div>
  );
}
