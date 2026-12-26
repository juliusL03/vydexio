import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button/Button";
import { Dialog } from "@/components/ui/dialog/Dialog";
import { Input } from "@/components/ui/input/Input";
import { Select } from "@/components/ui/select/Select";
import { Switch } from "@/components/ui/switch/Switch";
import { useToast } from "@/components/ui/toast/toast-context";
import { invokeCommand, normalizeError } from "@/lib/ipc";
import { useTheme } from "@/providers/theme-context";
import { formatBytes } from "@/lib/format";
import type { AppInfo, ClearTempResult, Settings, SettingsPatch, StorageStats } from "@/types/ipc";
import { pickPatch, sameSettings } from "@/routes/settings/settings-model";

const DEFAULTS: Omit<Settings, "downloadFolder"> = {
  theme: "dark",
  concurrency: 2,
  defaultVideoQuality: "ask",
  defaultAudioFormat: "ask",
  keepTempFiles: false,
  autoIndexLibrary: true,
  notifications: true,
  checkUpdates: true,
};

const QUALITY_OPTIONS = [
  { value: "ask", label: "Ask each time" },
  { value: "best", label: "Best available" },
  { value: "1080p", label: "1080p" },
  { value: "720p", label: "720p" },
];

const AUDIO_OPTIONS = [
  { value: "ask", label: "Ask each time" },
  { value: "m4a", label: "M4A (AAC)" },
  { value: "mp3", label: "MP3" },
  { value: "opus", label: "Opus" },
  { value: "flac", label: "FLAC" },
];

const CONCURRENCY_OPTIONS = [
  { value: "1", label: "1 (sequential)" },
  { value: "2", label: "2 (default)" },
  { value: "3", label: "3" },
  { value: "4", label: "4 (max)" },
];

const THEME_OPTIONS = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
  { value: "system", label: "System" },
];

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: () => invokeCommand<Settings>("get_settings"),
    staleTime: 30_000,
  });
  const storageQuery = useQuery({
    queryKey: ["storage-stats"],
    queryFn: () => invokeCommand<StorageStats>("get_storage_stats"),
    staleTime: 30_000,
  });
  const appInfoQuery = useQuery({
    queryKey: ["app-info"],
    queryFn: () => invokeCommand<AppInfo>("get_app_info"),
    staleTime: Infinity,
  });

  const [draftOverride, setDraftOverride] = useState<Settings | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearTemp, setConfirmClearTemp] = useState(false);

  const saved = settingsQuery.data;
  // Theme is applied immediately through ThemeProvider, so it is always read
  // from the live preference — including when another setting is dirty.
  const draft = useMemo(() => {
    const base = draftOverride ?? saved ?? null;
    return base ? { ...base, theme } : null;
  }, [draftOverride, saved, theme]);

  const dirty = useMemo(() => {
    if (!draft || !saved) return false;
    return !sameSettings(draft, saved);
  }, [draft, saved]);

  const saveMutation = useMutation({
    mutationFn: (patch: SettingsPatch) => invokeCommand<Settings>("update_settings", { patch }),
    onSuccess: async (next) => {
      setDraftOverride(next);
      setFolderError(null);
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
      await queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      toast({ title: "Settings saved", tone: "success" });
    },
    onError: (error) => {
      const appErr = normalizeError(error);
      if (appErr.code === "E_PATH_INVALID") {
        setFolderError(appErr.message);
      }
      toast({ title: appErr.message, tone: "danger" });
    },
  });

  const folderMutation = useMutation({
    mutationFn: () => invokeCommand<Settings>("choose_download_folder"),
    onSuccess: async (next) => {
      setFolderError(null);
      setDraftOverride((current) =>
        current ? { ...current, downloadFolder: next.downloadFolder } : next,
      );
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
      await queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
      toast({ title: "Download folder updated", tone: "success" });
    },
    onError: (error) => {
      const appErr = normalizeError(error);
      setFolderError(appErr.message);
    },
  });

  const clearTempMutation = useMutation({
    mutationFn: () => invokeCommand<ClearTempResult>("clear_temp_files"),
    onSuccess: async (result) => {
      setConfirmClearTemp(false);
      await queryClient.invalidateQueries({ queryKey: ["storage-stats"] });
      toast({
        title: "Temp files cleared",
        description: `Freed ${formatBytes(result.bytesFreed)}.`,
        tone: "success",
      });
    },
    onError: (error) => toast({ title: normalizeError(error).message, tone: "danger" }),
  });

  const onSave = () => {
    if (!draft || !saved) return;
    const patch = pickPatch(draft, saved);
    if (Object.keys(patch).length === 0) return;
    saveMutation.mutate(patch);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!draft || !saved || saveMutation.isPending) return;
        const patch = pickPatch(draft, saved);
        if (Object.keys(patch).length === 0) return;
        saveMutation.mutate(patch);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [draft, saved, saveMutation]);

  const onReset = () => {
    if (!saved) return;
    setDraftOverride({
      ...DEFAULTS,
      downloadFolder: saved.downloadFolder,
      theme,
    });
    void setTheme("dark");
    setFolderError(null);
    setConfirmReset(false);
  };

  const tempBytes = storageQuery.data?.tempBytes ?? 0;
  const onClearTemp = () => {
    if (tempBytes > 100 * 1024 * 1024) {
      setConfirmClearTemp(true);
      return;
    }
    clearTempMutation.mutate();
  };

  if (settingsQuery.isLoading || !draft) {
    return <div className="py-10 text-[13px] text-text-secondary">Loading settings…</div>;
  }
  if (settingsQuery.isError || !saved) {
    return (
      <div className="py-10 text-[13px] text-error">
        {normalizeError(settingsQuery.error).message}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-[28px] font-semibold leading-8 text-text">Settings</h2>
          <p className="text-[14px] text-text-secondary">
            Configure how Vydexio handles downloads, storage, and local behavior.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={() => setConfirmReset(true)} variant="secondary">
            Reset
          </Button>
          <Button
            disabled={!dirty || saveMutation.isPending}
            loading={saveMutation.isPending}
            onClick={onSave}
          >
            Save changes
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-6 pb-4">
        <section className="rounded-lg border border-border bg-surface p-6">
          <h3 className="text-[16px] font-semibold text-text">Processing</h3>
          <p className="mt-1 text-[12px] text-text-secondary">
            How downloads are handled by default.
          </p>
          <div className="mt-5 space-y-5">
            <Row
              label="Simultaneous downloads"
              description="Higher values use more bandwidth and CPU. Applies to new jobs."
            >
              <div className="w-[220px]">
                <Select
                  aria-label="Simultaneous downloads"
                  onChange={(e) =>
                    setDraftOverride({
                      ...draft,
                      concurrency: Number(e.target.value) as Settings["concurrency"],
                    })
                  }
                  options={CONCURRENCY_OPTIONS}
                  value={String(draft.concurrency)}
                />
              </div>
            </Row>
            <Row
              label="Default video quality"
              description="Used as the preselection in New Download."
            >
              <div className="w-[220px]">
                <Select
                  aria-label="Default video quality"
                  onChange={(e) =>
                    setDraftOverride({
                      ...draft,
                      defaultVideoQuality: e.target.value as Settings["defaultVideoQuality"],
                    })
                  }
                  options={QUALITY_OPTIONS}
                  value={draft.defaultVideoQuality}
                />
              </div>
            </Row>
            <Row
              label="Default audio format"
              description="Used as the preselection for audio conversion."
            >
              <div className="w-[220px]">
                <Select
                  aria-label="Default audio format"
                  onChange={(e) =>
                    setDraftOverride({
                      ...draft,
                      defaultAudioFormat: e.target.value as Settings["defaultAudioFormat"],
                    })
                  }
                  options={AUDIO_OPTIONS}
                  value={draft.defaultAudioFormat}
                />
              </div>
            </Row>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-6">
          <h3 className="text-[16px] font-semibold text-text">Storage</h3>
          <p className="mt-1 text-[12px] text-text-secondary">
            Where files are stored and how temp files are handled.
          </p>
          <div className="mt-5 space-y-5">
            <Row label="Download folder" description="Changing this does not move existing files.">
              <div className="flex w-[420px] items-center gap-3">
                <div className="min-w-0 flex-1">
                  <Input aria-label="Download folder" readOnly value={draft.downloadFolder} />
                </div>
                <Button
                  loading={folderMutation.isPending}
                  onClick={() => folderMutation.mutate()}
                  variant="secondary"
                >
                  Change
                </Button>
              </div>
            </Row>
            {folderError ? (
              <p className="text-[12px] text-error" role="alert">
                {folderError}
              </p>
            ) : null}
            <Row
              label="Keep temporary files"
              description="Keep partial/temp files after downloads finish or fail."
            >
              <Switch
                aria-label="Keep temporary files"
                checked={draft.keepTempFiles}
                onChange={(checked) => setDraftOverride({ ...draft, keepTempFiles: checked })}
              />
            </Row>
            <Row
              label="Temporary files"
              description={`Managed temp folder size: ${formatBytes(tempBytes)}.`}
            >
              <Button
                loading={clearTempMutation.isPending}
                onClick={onClearTemp}
                variant="secondary"
              >
                Clear temp files
              </Button>
            </Row>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-6">
          <h3 className="text-[16px] font-semibold text-text">Behavior</h3>
          <p className="mt-1 text-[12px] text-text-secondary">Local app behavior.</p>
          <div className="mt-5 space-y-5">
            <Row label="Theme" description="Applies immediately.">
              <div className="w-[220px]">
                <Select
                  aria-label="Theme"
                  onChange={(e) => void setTheme(e.target.value as Settings["theme"])}
                  options={THEME_OPTIONS}
                  value={draft.theme}
                />
              </div>
            </Row>
            <Row
              label="Auto-index library"
              description="Index completed downloads into the local library."
            >
              <Switch
                aria-label="Auto-index library"
                checked={draft.autoIndexLibrary}
                onChange={(checked) => setDraftOverride({ ...draft, autoIndexLibrary: checked })}
              />
            </Row>
            <Row label="Notifications" description="Show local notifications for download events.">
              <Switch
                aria-label="Notifications"
                checked={draft.notifications}
                onChange={(checked) => setDraftOverride({ ...draft, notifications: checked })}
              />
            </Row>
            <Row
              label="Check for updates"
              description="Check for updates when available (no auto-install)."
            >
              <Switch
                aria-label="Check for updates"
                checked={draft.checkUpdates}
                onChange={(checked) => setDraftOverride({ ...draft, checkUpdates: checked })}
              />
            </Row>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-6">
          <h3 className="text-[16px] font-semibold text-text">About & legal</h3>
          <p className="mt-1 text-[12px] text-text-secondary">
            Version and local workspace information.
          </p>
          <div className="mt-5 space-y-3 text-[13px]">
            <InfoRow label="Version" value={appInfoQuery.data?.version ?? "—"} />
            <InfoRow
              label="Platform"
              value={
                appInfoQuery.data ? `${appInfoQuery.data.os} (${appInfoQuery.data.arch})` : "—"
              }
            />
            <InfoRow label="Developer" value="Julius Legaspi" />
            <div className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-b-0">
              <span className="text-text-secondary">GitHub</span>
              <a
                className="text-accent hover:underline"
                href="https://github.com/juliusL03"
                rel="noreferrer"
                target="_blank"
              >
                github.com/juliusL03
              </a>
            </div>
            <InfoRow
              label="Storage used by library"
              value={formatBytes(storageQuery.data?.libraryBytes ?? 0)}
            />
            <InfoRow
              label="Download folder size"
              value={formatBytes(storageQuery.data?.downloadFolderBytes ?? 0)}
            />
          </div>
          <p className="mt-5 text-[12px] text-text-secondary">
            Vydexio is for personal, authorized media only. Do not use it to bypass DRM, paywalls,
            logins, or access controls.
          </p>
        </section>
      </div>

      <Dialog
        actions={
          <>
            <Button onClick={() => setConfirmReset(false)} variant="secondary">
              Cancel
            </Button>
            <Button onClick={onReset} variant="danger">
              Reset settings
            </Button>
          </>
        }
        description="This restores default settings. Your download folder and existing files will not be changed."
        onClose={() => setConfirmReset(false)}
        open={confirmReset}
        title="Reset settings?"
      />

      <Dialog
        actions={
          <>
            <Button onClick={() => setConfirmClearTemp(false)} variant="secondary">
              Cancel
            </Button>
            <Button
              loading={clearTempMutation.isPending}
              onClick={() => clearTempMutation.mutate()}
              variant="danger"
            >
              Clear temp files
            </Button>
          </>
        }
        description={`This will remove temporary files (${formatBytes(tempBytes)}). Active downloads may be affected if they rely on temp data.`}
        onClose={() => setConfirmClearTemp(false)}
        open={confirmClearTemp}
        title="Clear temporary files?"
      />
    </div>
  );
}

function Row({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-6 border-b border-border pb-5 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-text">{label}</p>
        {description ? <p className="mt-1 text-[12px] text-text-secondary">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-b-0">
      <span className="text-text-secondary">{label}</span>
      <span className="text-text">{value}</span>
    </div>
  );
}
