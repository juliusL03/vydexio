import { MediaThumb } from "@/components/ui/media-thumb/MediaThumb";
import { containerLabel, formatBytes, formatDuration } from "@/lib/format";
import type { MediaFormat } from "@/types/ipc";
import type { OkResult } from "./reducer";

type SourceSummaryProps = {
  readonly result: OkResult;
  /** Format whose size/resolution describe the analyzed source. */
  readonly reference: MediaFormat | undefined;
};

/**
 * `3:3584` — 248×144 preview, overline, 22px title, then duration · size ·
 * resolution and the source line. Long titles clamp to two lines (COMPONENTS).
 */
export function SourceSummary({ result, reference }: SourceSummaryProps) {
  const duration = formatDuration(result.durationSec);
  const size = reference?.sizeBytes === undefined ? undefined : formatBytes(reference.sizeBytes);
  const resolution =
    reference?.width !== undefined && reference.height !== undefined
      ? `${reference.width} × ${reference.height}`
      : undefined;
  const meta = [duration, size, resolution]
    .filter((part): part is string => Boolean(part))
    .join("  ·  ");
  const container = containerLabel(reference?.container) ?? "Media";

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6 md:flex-row md:items-center">
      <MediaThumb
        className="h-[144px] w-full shrink-0 md:w-[248px]"
        iconSize={32}
        kind={result.mediaKind}
        label={result.title}
        {...(result.thumbnailUrl === undefined ? {} : { src: result.thumbnailUrl })}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-micro font-semibold text-success">LINK ANALYZED SUCCESSFULLY</p>
        <h3 className="line-clamp-2 text-dialog-title font-semibold text-text" title={result.title}>
          {result.title}
        </h3>
        {meta && <p className="text-label text-text-secondary">{meta}</p>}
        <p className="text-caption text-text-secondary">
          Source: {result.sourceSite} · Direct {container}
        </p>
      </div>
    </section>
  );
}
