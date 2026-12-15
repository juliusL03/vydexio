import { Badge } from "@/components/ui/badge/Badge";
import { Button } from "@/components/ui/button/Button";
import { Icon } from "@/components/ui/icon/Icon";
import { Menu, MenuItem } from "@/components/ui/menu/Menu";
import { ProgressBar } from "@/components/ui/progress/ProgressBar";
import { MediaThumb } from "@/components/ui/media-thumb/MediaThumb";
import type { DownloadJob } from "@/types/ipc";
import {
  badgeStatus,
  canCancel,
  canPause,
  canResume,
  canRetry,
  formatEta,
  formatSpeed,
  jobToProgressValue,
  metaLine,
  percentLabel,
  primaryActionLabel,
  progressState,
  statusLabel,
} from "./queue-model";

type Props = {
  job: DownloadJob;
  selected: boolean;
  onSelect: () => void;
  onPause: (job: DownloadJob) => void;
  onResume: (job: DownloadJob) => void;
  onCancel: (job: DownloadJob) => void;
  onRetry: (job: DownloadJob) => void;
  onOpen: (job: DownloadJob) => void;
  onReveal: (job: DownloadJob) => void;
  onRemove: (job: DownloadJob) => void;
};

export function QueueRow({
  job,
  selected,
  onSelect,
  onPause,
  onResume,
  onCancel,
  onRetry,
  onOpen,
  onReveal,
  onRemove,
}: Props) {
  const meta = metaLine(job);
  const showProgress = job.status !== "completed" && job.status !== "canceled";
  const pct = percentLabel(job);
  const speed = job.status === "active" ? formatSpeed(job.speedBps) : "—";
  const eta = job.status === "active" ? formatEta(job.etaSec) : "—";
  const action = primaryActionLabel(job);

  const handlePrimary = () => {
    if (job.status === "active" || job.status === "converting") onPause(job);
    else if (job.status === "paused" || job.status === "interrupted") onResume(job);
    else if (job.status === "failed" || job.status === "canceled") onRetry(job);
    else if (job.status === "completed") onOpen(job);
    else if (job.status === "waiting") onCancel(job);
  };

  const primaryDisabled = job.status === "pausing" || job.status === "canceling";

  return (
    <div
      className={[
        "flex items-center gap-6 rounded-lg border bg-surface p-3",
        selected ? "border-primary" : "border-border",
      ].join(" ")}
      data-job-id={job.id}
      data-status={job.status}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      role="row"
      tabIndex={0}
    >
      <div className="h-[52px] w-20 shrink-0 overflow-hidden rounded-md">
        <MediaThumb kind={job.mediaKind === "audio" ? "audio" : "video"} />
      </div>

      <div className="min-w-0 w-[300px] shrink-0">
        <p className="truncate text-[13px] font-semibold text-text" title={job.title}>
          {job.title}
        </p>
        <p className="mt-1 truncate text-[11px] text-text-secondary" title={meta}>
          {meta || job.sourceUrl}
        </p>
        {job.status === "failed" && job.errorMessage ? (
          <p className="mt-1 truncate text-[11px] text-error" title={job.errorMessage}>
            {job.errorMessage}
          </p>
        ) : null}
        {job.status === "interrupted" ? (
          <p className="mt-1 truncate text-[11px] text-warning">Interrupted — app closed</p>
        ) : null}
        {job.status === "paused" && !job.isResumable ? (
          <p className="mt-1 truncate text-[11px] text-warning">
            Source does not support resume — will restart.
          </p>
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            {showProgress ? (
              <ProgressBar
                className="h-1"
                label={`${job.title} progress`}
                state={progressState(job.status)}
                value={jobToProgressValue(job)}
              />
            ) : (
              <div className="h-1 w-full rounded-md bg-border" aria-hidden="true">
                {job.status === "completed" ? (
                  <div className="h-1 w-full rounded-md bg-success" />
                ) : null}
              </div>
            )}
          </div>
          <span className="w-10 shrink-0 text-right text-[12px] font-medium text-text-secondary">
            {job.status === "completed" ? "100%" : pct}
          </span>
        </div>
      </div>

      <div className="w-[72px] shrink-0">
        <p className="text-[11px] text-text-secondary">Speed</p>
        <p className="mt-1 text-[12px] font-medium text-text">{speed}</p>
      </div>
      <div className="w-[72px] shrink-0">
        <p className="text-[11px] text-text-secondary">ETA</p>
        <p className="mt-1 text-[12px] font-medium text-text">{eta}</p>
      </div>

      <div className="w-[112px] shrink-0">
        <Badge label={statusLabel(job.status)} status={badgeStatus(job.status)} />
      </div>

      <div className="flex w-[132px] shrink-0 items-center gap-4">
        <Button
          className="h-10 w-24 min-w-24 px-0"
          disabled={primaryDisabled}
          onClick={(e) => {
            e.stopPropagation();
            handlePrimary();
          }}
          variant={
            job.status === "completed"
              ? "secondary"
              : job.status === "failed" || job.status === "canceled"
                ? "secondary"
                : "secondary"
          }
        >
          {action}
        </Button>
        <Menu
          label="Queue row actions"
          trigger={
            <button
              aria-label={`More actions for ${job.title}`}
              className="inline-flex size-5 items-center justify-center rounded-sm text-text-secondary hover:text-text"
              onClick={(e) => e.stopPropagation()}
              type="button"
            >
              <Icon name="menu-more" size={20} />
            </button>
          }
        >
          {canPause(job) ? <MenuItem onSelect={() => onPause(job)}>Pause</MenuItem> : null}
          {canResume(job) ? (
            <MenuItem onSelect={() => onResume(job)}>
              {job.isResumable ? "Resume" : "Restart"}
            </MenuItem>
          ) : null}
          {canCancel(job) ? (
            <MenuItem onSelect={() => onCancel(job)} tone="danger">
              Cancel download
            </MenuItem>
          ) : null}
          {canRetry(job) ? <MenuItem onSelect={() => onRetry(job)}>Retry</MenuItem> : null}
          {job.status === "completed" ? (
            <MenuItem onSelect={() => onOpen(job)}>Open file</MenuItem>
          ) : null}
          {job.status === "completed" ? (
            <MenuItem disabled={!job.filePath} onSelect={() => onReveal(job)}>
              Reveal in folder
            </MenuItem>
          ) : null}
          {job.status === "failed" ? (
            <MenuItem disabled={!job.filePath} onSelect={() => onReveal(job)}>
              View file location
            </MenuItem>
          ) : null}
          {isTerminalStatus(job.status) ? (
            <MenuItem onSelect={() => onRemove(job)}>Remove from queue</MenuItem>
          ) : null}
        </Menu>
      </div>
    </div>
  );
}

function isTerminalStatus(status: DownloadJob["status"]): boolean {
  return (
    status === "completed" ||
    status === "failed" ||
    status === "canceled" ||
    status === "interrupted"
  );
}
