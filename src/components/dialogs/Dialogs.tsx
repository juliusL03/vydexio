import { useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button/Button";
import { Dialog } from "@/components/ui/dialog/Dialog";
import { Icon } from "@/components/ui/icon/Icon";

type BaseProps = {
  readonly open: boolean;
  readonly onClose: () => void;
};

const safeButton = "w-44";
const primaryButton = "w-52";
const dangerButton = "w-52";

function CloseButton({
  onClose,
  children,
}: {
  readonly onClose: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Button className={safeButton} onClick={onClose} variant="secondary">
      {children}
    </Button>
  );
}

/** `3:4907` — destructive: the safe action is focused first. */
export function ConfirmCancelDownloadDialog({
  open,
  onClose,
  fileName = "Alpine escape — Official film.mp4",
  percent = 64,
  onConfirm,
}: BaseProps & {
  readonly fileName?: string;
  readonly percent?: number;
  readonly onConfirm?: () => void;
}) {
  const keepRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      actions={
        <>
          <Button className={safeButton} onClick={onClose} ref={keepRef} variant="secondary">
            Keep downloading
          </Button>
          <Button
            className={dangerButton}
            onClick={() => {
              onConfirm?.();
              onClose();
            }}
            variant="danger"
          >
            Cancel download
          </Button>
        </>
      }
      description={`${fileName} is ${percent}% downloaded. Cancelling removes its temporary data.`}
      icon="warning"
      initialFocusRef={keepRef}
      onClose={onClose}
      open={open}
      title="Cancel this download?"
    />
  );
}

/** `3:4924` — destructive: the safe action is focused first. */
export function ConfirmDeleteFileDialog({
  open,
  onClose,
  fileName = "Alpine escape — Official film.mp4",
  size = "248 MB",
  onConfirm,
}: BaseProps & {
  readonly fileName?: string;
  readonly size?: string;
  readonly onConfirm?: () => void;
}) {
  const keepRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog
      actions={
        <>
          <Button className={safeButton} onClick={onClose} ref={keepRef} variant="secondary">
            Keep file
          </Button>
          <Button
            className={dangerButton}
            onClick={() => {
              onConfirm?.();
              onClose();
            }}
            variant="danger"
          >
            Delete file
          </Button>
        </>
      }
      description={`${fileName} (${size}) will be removed from this device. This cannot be undone in VYDEXIO.`}
      icon="trash"
      initialFocusRef={keepRef}
      onClose={onClose}
      open={open}
      title="Delete this local file?"
    />
  );
}

/** `3:4941` — information, with a selected-folder preview. */
export function ChangeDownloadFolderDialog({
  open,
  onClose,
  folder = "~/Movies/VYDEXIO",
  onSave,
}: BaseProps & {
  readonly folder?: string;
  readonly onSave?: (folder: string) => void;
}) {
  return (
    <Dialog
      actions={
        <>
          <Button className={safeButton} onClick={onClose} variant="secondary">
            Cancel
          </Button>
          <Button
            className={primaryButton}
            onClick={() => {
              onSave?.(folder);
              onClose();
            }}
          >
            Save folder
          </Button>
        </>
      }
      description="New downloads will be saved to the selected folder. Existing files will not be moved."
      icon="folder"
      onClose={onClose}
      open={open}
      title="Choose a download folder"
    >
      <div className="flex h-12 items-center gap-4 bg-background p-3">
        <Icon className="text-text-secondary" name="folder" size={20} />
        <span className="truncate text-label text-text">{folder}</span>
      </div>
    </Dialog>
  );
}

/** `3:4963` — information. */
export function UnsupportedLinkDialog({
  open,
  onClose,
  onTryAnotherLink,
}: BaseProps & { readonly onTryAnotherLink?: () => void }) {
  return (
    <Dialog
      actions={
        <>
          <CloseButton onClose={onClose}>Close</CloseButton>
          <Button
            className={primaryButton}
            onClick={() => {
              onTryAnotherLink?.();
              onClose();
            }}
          >
            Try another link
          </Button>
        </>
      }
      description="Use a direct media URL or a source that explicitly permits downloads. We cannot extract protected streams."
      icon="link"
      onClose={onClose}
      open={open}
      title="This link isn’t supported"
    />
  );
}

/** `3:4980` — information. */
export function DownloadCompletedDialog({
  open,
  onClose,
  fileName = "Alpine escape — Official film.mp4",
  folder = "~/Downloads/VYDEXIO",
  onOpenFolder,
  onOpenFile,
}: BaseProps & {
  readonly fileName?: string;
  readonly folder?: string;
  readonly onOpenFolder?: () => void;
  readonly onOpenFile?: () => void;
}) {
  return (
    <Dialog
      actions={
        <>
          <Button className={safeButton} onClick={onOpenFolder} variant="secondary">
            Open folder
          </Button>
          <Button className={primaryButton} onClick={onOpenFile}>
            Open file
          </Button>
        </>
      }
      description={`${fileName} was saved to ${folder}.`}
      icon="check"
      onClose={onClose}
      open={open}
      title="Your media is ready"
    />
  );
}

/** `3:4997` — information. */
export function DownloadFailedDialog({
  open,
  onClose,
  onRetry,
}: BaseProps & { readonly onRetry?: () => void }) {
  return (
    <Dialog
      actions={
        <>
          <CloseButton onClose={onClose}>Dismiss</CloseButton>
          <Button
            className={primaryButton}
            onClick={() => {
              onRetry?.();
              onClose();
            }}
          >
            Retry download
          </Button>
        </>
      }
      description="The connection was lost. Check your network and retry to continue where the source supports resuming."
      icon="warning"
      onClose={onClose}
      open={open}
      title="Download interrupted"
    />
  );
}

/** `3:5014` — information. */
export function UpdateAvailableDialog({
  open,
  onClose,
  onViewUpdate,
}: BaseProps & { readonly onViewUpdate?: () => void }) {
  return (
    <Dialog
      actions={
        <>
          <CloseButton onClose={onClose}>Later</CloseButton>
          <Button
            className={primaryButton}
            onClick={() => {
              onViewUpdate?.();
              onClose();
            }}
          >
            View update
          </Button>
        </>
      }
      description="VYDEXIO update preview · Version TBD. Download the update when you’re ready; your local library stays in place."
      icon="refresh"
      onClose={onClose}
      open={open}
      title="A fresh version is ready"
    />
  );
}

/** `3:5031` — information. */
export function SourceRestrictionDialog({
  open,
  onClose,
  onUseAnotherLink,
}: BaseProps & { readonly onUseAnotherLink?: () => void }) {
  return (
    <Dialog
      actions={
        <>
          <CloseButton onClose={onClose}>Close</CloseButton>
          <Button
            className={primaryButton}
            onClick={() => {
              onUseAnotherLink?.();
              onClose();
            }}
          >
            Use another link
          </Button>
        </>
      }
      description="This source does not permit this download. VYDEXIO cannot bypass DRM, authentication or platform restrictions."
      icon="shield"
      onClose={onClose}
      open={open}
      title="Respect the source"
    />
  );
}
