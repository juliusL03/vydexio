import { useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@/providers/theme-context";
import { ActivityIndicator } from "./ActivityIndicator";
import { IconButton } from "./IconButton";
import { WindowControls } from "./WindowControls";
import { routeTitles } from "./navigation";
import type { WindowPlatform } from "./platform";

type WindowHeaderProps = {
  /** Live count from `app_bootstrap`; `undefined` while it is loading. */
  readonly activeDownloads?: number | undefined;
  readonly platform?: WindowPlatform | undefined;
};

/**
 * Fixed 72px header (`3:343`): 14px/600 page title at the 32px inset, then the
 * activity indicator and 32×32 buttons at a 16px gap, then window controls.
 */
export function WindowHeader({ activeDownloads, platform }: WindowHeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { resolved, setTheme, isUpdating } = useTheme();
  const title = routeTitles[pathname] ?? "Vydexio";

  return (
    <header className="flex h-[72px] shrink-0 items-center gap-4 border-b border-border px-4 xl:px-6 min-[1440px]:px-8">
      <h1 className="min-w-0 flex-1 truncate text-body font-semibold text-text">{title}</h1>

      <ActivityIndicator activeDownloads={activeDownloads} className="max-[1200px]:hidden" />

      <IconButton
        disabled={isUpdating}
        icon="sun"
        label={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        onClick={() => {
          void setTheme(resolved === "dark" ? "light" : "dark");
        }}
      />
      <IconButton disabled icon="bell" label="Notifications (none)" />
      <IconButton
        icon="user"
        label="Account and License"
        onClick={() => {
          void navigate("/account");
        }}
      />

      <WindowControls platform={platform} />
    </header>
  );
}
