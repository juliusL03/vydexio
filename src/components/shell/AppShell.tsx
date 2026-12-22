import type { ReactNode } from "react";
import { useBootstrap } from "@/providers/bootstrap-context";
import { GlobalPlayerBar } from "./GlobalPlayerBar";
import { LocalStatusBar } from "./LocalStatusBar";
import { PageContainer } from "./PageContainer";
import { Sidebar } from "./Sidebar";
import { WindowHeader } from "./WindowHeader";
import type { WindowPlatform } from "./platform";

type AppShellProps = {
  readonly children: ReactNode;
  readonly activeDownloads?: number | undefined;
  readonly platform?: WindowPlatform | undefined;
};

/**
 * Fixed two-column shell: 224px rail, 72px header, 32px content inset.
 * Only the content region scrolls (DESIGN_SYSTEM §1).
 */
export function AppShell({ children, activeDownloads, platform }: AppShellProps) {
  const state = useBootstrap();
  // No provider = isolated shell story/snapshot, keep the designed sample.
  const resolvedActive =
    activeDownloads ?? (state === null ? 2 : state.data?.bootstrap.stats.active);

  return (
    <div className="grid h-full grid-cols-[224px_minmax(0,1fr)] overflow-hidden bg-background text-text">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-col">
        <WindowHeader activeDownloads={resolvedActive} platform={platform} />
        <div className="shrink-0 px-4 pt-4 xl:px-6 xl:pt-6 min-[1440px]:px-8 min-[1440px]:pt-8">
          <LocalStatusBar />
        </div>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <PageContainer>{children}</PageContainer>
        </main>
        <GlobalPlayerBar />
      </div>
    </div>
  );
}
