import { Icon } from "@/components/ui/icon/Icon";
import { usePlayerOptional } from "@/providers/PlayerProvider";

function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function GlobalPlayerBar() {
  const player = usePlayerOptional();
  if (!player?.currentItem) return null;

  const progressMax = player.duration > 0 ? player.duration : 0;
  const progressValue = Math.min(player.currentTime, progressMax || 0);

  return (
    <div className="shrink-0 border-t border-border bg-sidebar px-4 py-2 xl:px-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 w-[220px]">
          <p className="truncate text-[12px] font-medium text-text">{player.currentItem.title}</p>
          <p className="truncate text-[10px] text-text-secondary">Now playing in app</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous"
            className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:text-text"
            onClick={player.previous}
          >
            <Icon name="previous" size={16} />
          </button>
          <button
            type="button"
            aria-label={player.playing ? "Pause" : "Play"}
            className="inline-flex size-8 items-center justify-center rounded-full bg-primary text-bg hover:bg-primary-hover"
            onClick={player.togglePlayPause}
          >
            <Icon name={player.playing ? "pause" : "play"} size={16} />
          </button>
          <button
            type="button"
            aria-label="Next"
            className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:text-text"
            onClick={player.next}
          >
            <Icon name="next" size={16} />
          </button>
        </div>
        <span className="w-9 text-right text-[10px] tabular-nums text-text-secondary">
          {formatDuration(player.currentTime)}
        </span>
        <input
          aria-label="Seek"
          className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--color-primary)]"
          max={progressMax || 0}
          min={0}
          step={0.1}
          type="range"
          value={progressValue}
          onChange={(e) => player.seek(Number(e.target.value))}
        />
        <span className="w-9 text-[10px] tabular-nums text-text-secondary">
          {formatDuration(player.duration)}
        </span>
        <button
          type="button"
          aria-label={player.muted ? "Unmute" : "Mute"}
          className="inline-flex size-8 items-center justify-center rounded-md text-text-secondary hover:text-text"
          onClick={player.toggleMute}
        >
          <Icon name={player.muted || player.volume === 0 ? "volume-mute" : "volume"} size={16} />
        </button>
      </div>
    </div>
  );
}
