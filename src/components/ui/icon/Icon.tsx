import arrow from "@/assets/icons/arrow.svg?raw";
import bell from "@/assets/icons/bell.svg?raw";
import check from "@/assets/icons/check.svg?raw";
import chevron from "@/assets/icons/chevron.svg?raw";
import copy from "@/assets/icons/copy.svg?raw";
import download from "@/assets/icons/download.svg?raw";
import file from "@/assets/icons/file.svg?raw";
import folder from "@/assets/icons/folder.svg?raw";
import grid from "@/assets/icons/grid.svg?raw";
import history from "@/assets/icons/history.svg?raw";
import home from "@/assets/icons/home.svg?raw";
import library from "@/assets/icons/library.svg?raw";
import link from "@/assets/icons/link.svg?raw";
import list from "@/assets/icons/list.svg?raw";
import menuMore from "@/assets/icons/menu-more.svg?raw";
import music from "@/assets/icons/music.svg?raw";
import next from "@/assets/icons/next.svg?raw";
import pause from "@/assets/icons/pause.svg?raw";
import play from "@/assets/icons/play.svg?raw";
import plus from "@/assets/icons/plus.svg?raw";
import previous from "@/assets/icons/previous.svg?raw";
import refresh from "@/assets/icons/refresh.svg?raw";
import search from "@/assets/icons/search.svg?raw";
import settings from "@/assets/icons/settings.svg?raw";
import shield from "@/assets/icons/shield.svg?raw";
import shuffle from "@/assets/icons/shuffle.svg?raw";
import sun from "@/assets/icons/sun.svg?raw";
import trash from "@/assets/icons/trash.svg?raw";
import user from "@/assets/icons/user.svg?raw";
import volume from "@/assets/icons/volume.svg?raw";
import volumeMute from "@/assets/icons/volume-mute.svg?raw";
import warning from "@/assets/icons/warning.svg?raw";
import x from "@/assets/icons/x.svg?raw";

/**
 * Every outline icon exported from `PAGE 02 — Design System` (`3:115`), never
 * redrawn. The exports hardcode `stroke="#9DA5B5"` and carry an inline `style`
 * attribute; rewriting them once at module scope lets Tailwind drive the colour
 * through `currentColor` and keeps the strict CSP (`style-src 'self'`) happy.
 */
const sources = {
  arrow,
  bell,
  check,
  chevron,
  copy,
  download,
  file,
  folder,
  grid,
  history,
  home,
  library,
  link,
  list,
  "menu-more": menuMore,
  music,
  next,
  pause,
  play,
  plus,
  previous,
  refresh,
  search,
  settings,
  shield,
  shuffle,
  sun,
  trash,
  user,
  volume,
  "volume-mute": volumeMute,
  warning,
  x,
} as const;

export type IconName = keyof typeof sources;

function normalize(svg: string): string {
  return svg
    .replace('width="24" height="24"', 'width="100%" height="100%"')
    .replaceAll('stroke="#9DA5B5"', 'stroke="currentColor"')
    .replace(' style="display: block;"', "");
}

const markup = Object.fromEntries(
  Object.entries(sources).map(([name, svg]) => [name, normalize(svg)]),
) as Record<IconName, string>;

/** The measured design only uses 16, 18, 20, 24, 32 and 40px icons. */
const sizeClasses = {
  16: "size-4",
  18: "size-[18px]",
  20: "size-5",
  24: "size-6",
  32: "size-8",
  40: "size-10",
} as const;

type IconProps = {
  readonly name: IconName;
  readonly size?: keyof typeof sizeClasses;
  readonly className?: string;
  /** Supply only when the icon is the sole carrier of meaning. */
  readonly label?: string;
};

export function Icon({ name, size = 24, className, label }: IconProps) {
  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={[
        "inline-flex shrink-0 items-center justify-center [&>svg]:block [&>svg]:size-full",
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      dangerouslySetInnerHTML={{ __html: markup[name] }}
      role={label ? "img" : undefined}
    />
  );
}
