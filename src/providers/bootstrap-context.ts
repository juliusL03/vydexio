import { createContext, useContext } from "react";
import type { AppError } from "@/types/ipc";
import type { OverviewData } from "@/types/overview";

export type BootstrapState = {
  readonly data: OverviewData | null;
  readonly loading: boolean;
  readonly error: AppError | null;
  readonly refresh: () => void;
};

export const BootstrapContext = createContext<BootstrapState | null>(null);

/**
 * `null` means "no provider" (isolated shell tests/snapshots). Components fall
 * back to their designed defaults in that case; a provider that is still
 * loading is distinguishable through `loading`.
 */
export function useBootstrap(): BootstrapState | null {
  return useContext(BootstrapContext);
}
