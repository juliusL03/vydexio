import type { ReactNode } from "react";

type PageContainerProps = {
  readonly children: ReactNode;
};

/**
 * Scrollable page surface (`3:364`): page content inside the shell scroll region.
 * Inset follows DESIGN_SYSTEM §8 — 32px at 1440, 24px at 1280, 16px at 1024.
 */
export function PageContainer({ children }: PageContainerProps) {
  return (
    <div className="flex min-h-full flex-col px-4 pt-6 pb-8 xl:px-6 min-[1440px]:px-8">
      {children}
    </div>
  );
}
