import { Button } from "@/components/ui/button/Button";
import { Icon } from "@/components/ui/icon/Icon";
import { abbreviateHome } from "@/lib/format";

type SaveToDeviceProps = {
  readonly folderPath: string;
  readonly changingFolder: boolean;
  readonly estimatedSize: string;
  readonly processing: string;
  readonly fileName: string;
  readonly canSubmit: boolean;
  readonly submitting: boolean;
  readonly blocker: string | null;
  readonly submitError: string | null;
  readonly onChangeLocation: () => void;
  readonly onSubmit: () => void;
  readonly onCancel: () => void;
};

/**
 * `3:3619` — 368px `Save to your device` card: location, transfer summary,
 * file name, then Cancel (96) + Download (208 in Figma, flexible here).
 */
export function SaveToDevice({
  folderPath,
  changingFolder,
  estimatedSize,
  processing,
  fileName,
  canSubmit,
  submitting,
  blocker,
  submitError,
  onChangeLocation,
  onSubmit,
  onCancel,
}: SaveToDeviceProps) {
  const displayPath = abbreviateHome(folderPath);

  return (
    <section className="flex w-full flex-col gap-4 rounded-lg border border-border bg-surface p-6 min-[1280px]:w-[368px] min-[1280px]:shrink-0">
      <h3 className="text-title font-semibold text-text">Save to your device</h3>

      <div className="flex flex-col gap-1">
        <p className="text-micro font-semibold text-text-secondary">DOWNLOAD LOCATION</p>
        <div className="flex items-center gap-4">
          <Icon className="shrink-0 text-text-secondary" name="folder" size={18} />
          <p className="min-w-0 truncate text-caption text-text" title={displayPath}>
            {displayPath}
          </p>
        </div>
      </div>

      <Button
        disabled={submitting}
        fullWidth
        loading={changingFolder}
        onClick={onChangeLocation}
        variant="secondary"
      >
        Change location
      </Button>

      <dl className="flex flex-col gap-2 text-caption text-text-secondary">
        <div className="flex items-center justify-between gap-4">
          <dt>Estimated size</dt>
          <dd className="text-right">{estimatedSize}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt>Processing</dt>
          <dd className="text-right">{processing}</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-1">
        <p className="text-micro font-semibold text-text-secondary">File name</p>
        <p
          className="line-clamp-2 text-caption break-all text-text"
          data-testid="output-file-name"
          title={fileName}
        >
          {fileName}
        </p>
      </div>

      {submitError && (
        <p className="text-caption text-error" role="alert">
          {submitError}
        </p>
      )}
      {!submitError && !canSubmit && blocker && !submitting && (
        <p className="text-caption text-text-secondary">{blocker}</p>
      )}

      <div className="flex items-center gap-4">
        <Button
          className="w-24 shrink-0"
          disabled={submitting}
          onClick={onCancel}
          variant="secondary"
        >
          Cancel
        </Button>
        <Button className="flex-1" disabled={!canSubmit} loading={submitting} onClick={onSubmit}>
          {submitting ? "Starting" : "Download"}
        </Button>
      </div>
    </section>
  );
}
