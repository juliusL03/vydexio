import { useLocation } from "react-router-dom";
import { routeTitles } from "./navigation";

/** Fixed 72px header; page title at x32, matching the measured design. */
export function WindowHeader() {
  const { pathname } = useLocation();
  const title = routeTitles[pathname] ?? "Vydexio";

  return (
    <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-border px-8">
      <h1 className="text-body font-semibold">{title}</h1>
      <p className="flex h-[18px] items-center gap-2 text-caption text-text-secondary">
        <span aria-hidden="true" className="size-2 rounded-full bg-warning" />
        Local engine idle
      </p>
    </header>
  );
}
