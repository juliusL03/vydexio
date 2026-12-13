import { useQuery } from "@tanstack/react-query";
import { isTauri } from "@tauri-apps/api/core";
import { useMemo, type ReactNode } from "react";
import { createFixtureOverview, fixtureScenario } from "@/lib/fixtures";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { BootstrapContext, type BootstrapState } from "@/providers/bootstrap-context";
import type { BootstrapPayload, LibraryItem, Page } from "@/types/ipc";
import type { OverviewData } from "@/types/overview";

async function fetchOverview(): Promise<OverviewData> {
  const bootstrap = await invokeCommand<BootstrapPayload>("app_bootstrap");
  // A failed library page must not blank the screen: the shell and stats are
  // still useful, so degrade to an empty recents list.
  const library = await invokeCommand<Page<LibraryItem>>("list_library", {
    limit: 6,
    sort: "newest",
  }).catch((): Page<LibraryItem> => ({ items: [], total: 0 }));
  return { bootstrap, recents: library.items };
}

/**
 * One bootstrap request per process (ADR-008: server state lives in TanStack
 * Query). In a browser or test the query starts with a fixture as `initialData`
 * so no async state update is needed; in Tauri it starts in the loading state.
 */
export function BootstrapProvider({ children }: { readonly children: ReactNode }) {
  const fixture = useMemo(() => (isTauri() ? null : createFixtureOverview(fixtureScenario())), []);

  const query = useQuery({
    queryKey: ["overview"],
    queryFn: fetchOverview,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
    ...(fixture ? { initialData: fixture } : {}),
  });

  const refetch = query.refetch;
  const value = useMemo<BootstrapState>(
    () => ({
      data: query.data ?? null,
      loading: query.isPending,
      error: query.error ? normalizeError(query.error) : null,
      refresh: () => {
        void refetch();
      },
    }),
    [query.data, query.isPending, query.error, refetch],
  );

  return <BootstrapContext.Provider value={value}>{children}</BootstrapContext.Provider>;
}
