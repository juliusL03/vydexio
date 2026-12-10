import bell from "@/assets/icons/bell.svg?raw";
import download from "@/assets/icons/download.svg?raw";
import folder from "@/assets/icons/folder.svg?raw";
import history from "@/assets/icons/history.svg?raw";
import home from "@/assets/icons/home.svg?raw";
import library from "@/assets/icons/library.svg?raw";
import plus from "@/assets/icons/plus.svg?raw";
import settings from "@/assets/icons/settings.svg?raw";
import sun from "@/assets/icons/sun.svg?raw";
import user from "@/assets/icons/user.svg?raw";

/**
 * Icons exported from Figma (`3:116`–`3:173`), never redrawn.
 *
 * The exports hardcode `stroke="#9DA5B5"` and carry an inline `style` attribute.
 * Rewriting them once at module scope lets Tailwind drive the colour through
 * `currentColor` and keeps the strict CSP (`style-src 'self'`) happy.
 */
const sources = {
  bell,
  download,
  folder,
  history,
  home,
  library,
  plus,
  settings,
  sun,
  user,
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

/** The measured design only uses 16, 18, 20 and 24px icons. */
const sizeClasses = {
  16: "size-4",
  18: "size-[18px]",
  20: "size-5",
  24: "size-6",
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
