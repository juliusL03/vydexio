import { cx } from "@/components/ui/cx";
import type { MediaKind } from "@/types/ipc";
import { AudioConversionList } from "./AudioConversionList";
import type { ReadyState } from "./reducer";
import { VideoFormatList } from "./VideoFormatList";

type FormatPickerProps = {
  readonly ready: ReadyState;
  readonly onTab: (tab: MediaKind) => void;
  readonly onSelectFormat: (formatId: string) => void;
  readonly onSelectAudio: (targetId: string) => void;
};

const TAB_LABELS: Readonly<Record<MediaKind, string>> = { video: "Video", audio: "Audio" };

/**
 * `3:3597` — `Format & quality` card: 36px tab pair, then the active list.
 * Both tabs appear only when the source offers both kinds, so an audio-only
 * result never shows an empty Video list.
 */
export function FormatPicker({ ready, onTab, onSelectFormat, onSelectAudio }: FormatPickerProps) {
  const { formats, audioTargets } = ready.result;
  const showTabs = formats.length > 0 && audioTargets.length > 0;
  const activeTab: MediaKind =
    ready.tab === "video" && formats.length > 0
      ? "video"
      : ready.tab === "audio" && audioTargets.length > 0
        ? "audio"
        : formats.length > 0
          ? "video"
          : "audio";

  return (
    <section className="flex min-w-0 flex-1 flex-col gap-4 rounded-lg border border-border bg-surface p-6">
      <h3 className="text-title font-semibold text-text">Format &amp; quality</h3>

      {showTabs && (
        <div aria-label="Media type" className="flex gap-4" role="tablist">
          {(["video", "audio"] as const).map((tab) => {
            const selected = activeTab === tab;
            return (
              <button
                aria-controls="format-options"
                aria-selected={selected}
                className={cx(
                  "flex h-9 flex-1 items-center justify-center rounded-md text-label font-medium transition-colors duration-[120ms]",
                  selected
                    ? "bg-primary text-text"
                    : "bg-elevated text-text-secondary hover:text-text",
                )}
                key={tab}
                onClick={() => {
                  onTab(tab);
                }}
                role="tab"
                type="button"
              >
                {TAB_LABELS[tab]}
              </button>
            );
          })}
        </div>
      )}

      <div id="format-options" role="tabpanel">
        {activeTab === "video" ? (
          <VideoFormatList
            formats={formats}
            onSelect={onSelectFormat}
            selectedId={ready.selectedFormatId}
          />
        ) : (
          <AudioConversionList
            durationSec={ready.result.durationSec}
            onSelect={onSelectAudio}
            selectedId={ready.selectedAudioId}
            targets={audioTargets}
          />
        )}
      </div>
    </section>
  );
}
