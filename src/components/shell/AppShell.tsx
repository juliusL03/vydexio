import type { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { WindowHeader } from "./WindowHeader";

type AppShellProps = {
  readonly children: ReactNode;
};

/**
 * Fixed two-column shell: 224px rail, 72px header, 32px content inset.
 * Only the content region scrolls (DESIGN_SYSTEM §1).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="grid h-full grid-cols-[224px_minmax(0,1fr)] overflow-hidden bg-background text-text">
      <Sidebar />
      <div className="flex min-w-0 flex-col">
        <WindowHeader />
        <main className="min-h-0 flex-1 overflow-y-auto px-8 pt-8 pb-8">{children}</main>
      </div>
    </div>
  );
}
