import type { ReactNode } from "react";
import { useBootstrap } from "@/providers/bootstrap-context";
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
      <div className="flex min-w-0 flex-col">
        <WindowHeader activeDownloads={resolvedActive} platform={platform} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <PageContainer>{children}</PageContainer>
        </main>
      </div>
    </div>
  );
}
