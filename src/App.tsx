import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/shell/AppShell";
import { ToastProvider } from "@/components/ui/toast/Toast";
import { BootstrapProvider } from "@/providers/BootstrapProvider";
import { PlayerProvider } from "@/providers/PlayerProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { AccountLicensePage } from "@/routes/account-license";
import { BrowserPage } from "@/routes/browser";
import { ComponentGalleryPage } from "@/routes/dev-components";
import { DownloadHistoryPage } from "@/routes/download-history";
import { DownloadQueuePage } from "@/routes/download-queue";
import { FuturePricingPage } from "@/routes/future-pricing";
import { MediaLibraryPage } from "@/routes/media-library";
import { NewDownloadPage } from "@/routes/new-download";
import { OverviewPage } from "@/routes/overview";
import { PlaylistsPage } from "@/routes/playlists";
import { SettingsPage } from "@/routes/settings";

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

/**
 * HashRouter, not BrowserRouter: the production build is served from a custom
 * asset protocol that has no history fallback, so a deep link must live in the hash.
 */
export function App() {
  const [queryClient] = useState(createQueryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <BootstrapProvider>
        <ToastProvider>
          <ThemeProvider>
            <PlayerProvider>
              <HashRouter>
                <AppShell>
                  <Routes>
                    <Route path="/browser" element={<BrowserPage />} />
                    <Route path="/" element={<OverviewPage />} />
                    <Route path="/new-download" element={<NewDownloadPage />} />
                    <Route path="/queue" element={<DownloadQueuePage />} />
                    <Route path="/history" element={<DownloadHistoryPage />} />
                    <Route path="/library" element={<MediaLibraryPage />} />
                    <Route path="/playlists" element={<PlaylistsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/account" element={<AccountLicensePage />} />
                    <Route path="/pricing" element={<FuturePricingPage />} />
                    {import.meta.env.DEV && (
                      <Route path="/dev/components" element={<ComponentGalleryPage />} />
                    )}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </AppShell>
              </HashRouter>
            </PlayerProvider>
          </ThemeProvider>
        </ToastProvider>
      </BootstrapProvider>
    </QueryClientProvider>
  );
}
