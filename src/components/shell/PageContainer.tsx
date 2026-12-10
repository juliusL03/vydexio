import type { ReactNode } from "react";
import { LocalStatusBar } from "./LocalStatusBar";

type PageContainerProps = {
  readonly children: ReactNode;
};

/**
 * Scrollable page surface (`3:364`): persistent status bar, then page content.
 * Inset follows DESIGN_SYSTEM §8 — 32px at 1440, 24px at 1280, 16px at 1024.
 */
export function PageContainer({ children }: PageContainerProps) {
  return (
    <div className="flex min-h-full flex-col gap-6 px-4 pt-4 pb-8 xl:px-6 xl:pt-6 min-[1440px]:px-8 min-[1440px]:pt-8">
      <LocalStatusBar />
      {children}
    </div>
  );
}
