import { Link } from "react-router-dom";
import { Icon } from "@/components/ui/icon/Icon";
import { formatBytes } from "@/lib/format";
import { useBootstrap } from "@/providers/bootstrap-context";

/** Storage summary `3:329`: 192×103, `Surface`, 12px radius, 16px padding. */
export function StorageSummary() {
  const state = useBootstrap();
  const storage = state?.data?.bootstrap.storage;

  let usage = "18.4 GB of 256 GB used";
  if (state !== null) {
    if (storage) {
      const used = storage.downloadFolderBytes + storage.tempBytes;
      usage = `${formatBytes(used)} of ${formatBytes(used + storage.freeDiskBytes)} used`;
    } else {
      usage = state.loading ? "Reading storage…" : "Storage unavailable";
    }
  }

  return (
    <Link
      aria-label={`Storage: ${usage} — open settings`}
      className="flex w-full flex-col gap-2 rounded-lg bg-surface p-4 transition-colors duration-[120ms] hover:bg-elevated"
      to="/settings"
    >
      <Icon className="text-text-secondary" name="folder" size={20} />
      <span className="text-caption font-medium text-text">Everything stays local</span>
      <span className="text-overline font-normal text-text-secondary">{usage}</span>
    </Link>
  );
}
