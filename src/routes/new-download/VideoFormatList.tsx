import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/icon/Icon";
import { formatMediaSize } from "@/lib/format";
import type { MediaFormat } from "@/types/ipc";
import { recommendedFormatId, sortFormats } from "./reducer";

type VideoFormatListProps = {
  readonly formats: readonly MediaFormat[];
  readonly selectedId: string | null;
  readonly onSelect: (formatId: string) => void;
};

/**
 * Video rows from `3:3467`, collapsed into one radio list: the Figma frame
 * draws a single selected format plus a separate quality list, but
 * `start_download` takes one `formatId`, so each source option is one row.
 * Best quality first; the recommended (best ≤1080p with audio) row is marked.
 */
export function VideoFormatList({ formats, selectedId, onSelect }: VideoFormatListProps) {
  const rows = sortFormats(formats);
  const recommendedId = recommendedFormatId(rows);
  const selected = rows.find((format) => format.id === selectedId);
  const missingAudio = selected !== undefined && !selected.hasAudio;

  return (
    <div className="flex flex-col gap-4">
      <div aria-label="Video format" className="flex flex-col gap-3" role="radiogroup">
        {rows.map((format) => {
          const isSelected = format.id === selectedId;
          const size = formatMediaSize(format.sizeBytes, format.estimateOnly) ?? "Size varies";
          const details = [
            format.bitrateKbps === undefined ? undefined : `${format.bitrateKbps} kbps`,
            format.fps === undefined ? undefined : `${format.fps} fps`,
          ]
            .filter((part): part is string => Boolean(part))
            .join(" · ");

          return (
            <label
              className={cx(
                "flex cursor-pointer items-start gap-4 rounded-lg border px-6 py-4 transition-colors duration-[120ms] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
                isSelected
                  ? "border-primary bg-elevated"
                  : "border-border bg-surface hover:border-text-secondary",
              )}
              key={format.id}
            >
              <input
                checked={isSelected}
                className="sr-only"
                name="video-format"
                onChange={() => {
                  onSelect(format.id);
                }}
                type="radio"
                value={format.id}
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
                  <span className="text-body font-semibold text-text">{format.label}</span>
                  {recommendedId === format.id && (
                    <span className="rounded-full bg-selection px-2 py-0.5 text-micro font-semibold text-primary-hover">
                      Recommended
                    </span>
                  )}
                  {!format.hasAudio && (
                    <span className="text-caption font-semibold text-warning">No audio</span>
                  )}
                </div>
                {details && <p className="text-caption text-text-secondary">{details}</p>}
              </div>
              <span className="shrink-0 text-label text-text-secondary">{size}</span>
            </label>
          );
        })}
      </div>

      {missingAudio && (
        <p className="flex items-start gap-2 text-caption text-warning" role="note">
          <Icon className="mt-0.5 shrink-0" name="warning" size={16} />
          <span>
            This format has no audio track. Choose another format if you need sound with the video.
          </span>
        </p>
      )}

      <p className="text-caption text-text-secondary">
        Only source-provided options are shown. Lower resolutions appear only when the source offers
        them.
      </p>
    </div>
  );
}
