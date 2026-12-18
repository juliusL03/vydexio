import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/icon/Icon";
import { estimateAudioBytes, formatMediaSize } from "@/lib/format";
import type { AudioTarget } from "@/types/ipc";

type AudioConversionListProps = {
  readonly targets: readonly AudioTarget[];
  readonly selectedId: string | null;
  readonly durationSec: number | undefined;
  readonly onSelect: (targetId: string) => void;
};

function ordered(targets: readonly AudioTarget[]): AudioTarget[] {
  const original = targets.filter((target) => target.id === "original");
  return [...original, ...targets.filter((target) => target.id !== "original")];
}

/**
 * Audio rows from `3:4154`. The frame only draws the MP3 target; the remaining
 * targets come from the engine contract (`AudioTarget`), so the list is built
 * from fixture/contract data using the same row language. Lossy→lossy notes are
 * always shown (page spec §E).
 */
export function AudioConversionList({
  targets,
  selectedId,
  durationSec,
  onSelect,
}: AudioConversionListProps) {
  const rows = ordered(targets);

  return (
    <div className="flex flex-col gap-4">
      <div className="max-h-72 overflow-y-auto overscroll-contain pr-1">
        <div aria-label="Audio format" className="flex flex-col gap-3" role="radiogroup">
          {rows.map((target) => {
            const isSelected = target.id === selectedId;
            const original = target.id === "original";
            const size =
              formatMediaSize(estimateAudioBytes(durationSec, target.bitrateKbps), true) ??
              "Size varies";
            const details = original
              ? "Keeps the source audio"
              : [
                  target.codec,
                  target.bitrateKbps === undefined ? undefined : `${target.bitrateKbps} kbps`,
                ]
                  .filter((part): part is string => Boolean(part))
                  .join(" · ");
            const lossyWarning = target.note?.toLowerCase().includes("lossy") ?? false;

            return (
              <label
                className={cx(
                  "flex cursor-pointer items-start gap-4 rounded-lg border px-6 py-4 transition-colors duration-[120ms] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
                  isSelected
                    ? "border-primary bg-elevated"
                    : "border-border bg-surface hover:border-text-secondary",
                )}
                key={target.id}
              >
                <input
                  checked={isSelected}
                  className="sr-only"
                  name="audio-target"
                  onChange={() => {
                    onSelect(target.id);
                  }}
                  type="radio"
                  value={target.id}
                />
                {isSelected ? (
                  <Icon className="mt-0.5 shrink-0 text-primary" name="check" size={20} />
                ) : (
                  <span
                    aria-hidden="true"
                    className="mt-0.5 size-5 shrink-0 rounded-full border border-border"
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-body font-semibold text-text">{target.label}</span>
                    {original && (
                      <span className="rounded-full bg-selection px-2 py-0.5 text-micro font-semibold text-primary-hover">
                        No conversion
                      </span>
                    )}
                  </div>
                  {details && <p className="text-caption text-text-secondary">{details}</p>}
                  {target.note && (
                    <p
                      className={cx(
                        "flex items-start gap-1.5 text-caption",
                        lossyWarning ? "text-warning" : "text-text-secondary",
                      )}
                    >
                      {lossyWarning && (
                        <Icon className="mt-0.5 shrink-0" name="warning" size={16} />
                      )}
                      <span>{target.note}</span>
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-label text-text-secondary">{size}</span>
              </label>
            );
          })}
        </div>
      </div>

      <p className="text-caption text-text-secondary">
        Conversions run on this device with FFmpeg. The original media file is preserved by default.
      </p>
    </div>
  );
}
