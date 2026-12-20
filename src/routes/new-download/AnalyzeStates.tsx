import { Button } from "@/components/ui/button/Button";
import { Icon, type IconName } from "@/components/ui/icon/Icon";
import type { AppError } from "@/types/ipc";
import type { FailureKind, RestrictReason } from "./reducer";

type PageIntroProps = {
  readonly title: string;
  readonly description: string;
};

/** Shared 28px/600 heading plus one 14px `Secondary` line. */
export function PageIntro({ title, description }: PageIntroProps) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-h2 font-semibold text-text">{title}</h2>
      <p className="text-body text-text-secondary">{description}</p>
    </div>
  );
}

type AnalyzingPanelProps = {
  readonly onCancel: () => void;
};

/** `3:3640` — 400×6 track under the copy, one 128×40 Cancel action. */
export function AnalyzingPanel({ onCancel }: AnalyzingPanelProps) {
  return (
    <section className="flex flex-col gap-6">
      <PageIntro description="This usually takes just a moment." title="Checking your link" />
      <div
        aria-live="polite"
        className="flex flex-col items-center gap-4 rounded-lg border border-border bg-surface px-6 py-[88px] text-center"
        role="status"
      >
        <Icon className="animate-spin text-text-secondary" name="refresh" size={40} />
        <p className="text-dialog-title font-semibold text-text">Analyzing your media link...</p>
        <p className="text-body text-text-secondary">
          Reading source information and available media.
        </p>
        <div
          aria-label="Analyzing"
          aria-valuetext="Analyzing"
          className="h-1.5 w-[400px] max-w-full overflow-hidden rounded-full bg-border"
          role="progressbar"
        >
          <div className="vy-analyze-bar h-full w-1/2 rounded-full bg-primary" />
        </div>
        <Button className="w-[128px]" onClick={onCancel} variant="secondary">
          Cancel
        </Button>
      </div>
    </section>
  );
}

const RESTRICTED_GUIDANCE =
  "VYDEXIO does not bypass DRM, sign-in requirements or source restrictions.";

function errorCopy(error: AppError | undefined): {
  readonly title: string;
  readonly body: string;
  readonly guidance: string;
} {
  if (error?.code === "E_ENGINE_UNAVAILABLE") {
    return {
      title: "Link analysis isn’t available yet",
      body: error.message,
      guidance:
        "The local analyzer arrives with the download engine. Nothing is downloaded until you choose a format.",
    };
  }
  const detail = error?.detail?.trim();
  return {
    title: "Couldn’t check that link",
    body:
      detail ||
      error?.message ||
      "The link could not be reached. Check your connection and try again.",
    guidance: "Your connection may have dropped. Retrying is safe.",
  };
}

type FailurePanelProps = {
  readonly kind: FailureKind;
  readonly error?: AppError | undefined;
  readonly reason?: RestrictReason | undefined;
  readonly onRetry: () => void;
  readonly onReset: () => void;
  readonly onOverview: () => void;
};

/**
 * Designed failure surfaces `3:3767` (unsupported), `3:3896` (unavailable),
 * `3:4025` (restricted), plus the undesigned network-error branch. Restricted
 * and unsupported results never offer a bypass or a retry.
 */
export function FailurePanel({ kind, error, onRetry, onReset, onOverview }: FailurePanelProps) {
  let icon: IconName = "warning";
  let title: string;
  let body: string;
  let guidance: string;
  let primaryLabel: string;
  let primaryAction: () => void;

  switch (kind) {
    case "unsupported":
      title = "This link isn’t supported";
      body = "This URL doesn’t point to a supported downloadable media file.";
      guidance = "Try a direct MP4, WebM, MP3 or another supported media URL.";
      primaryLabel = "Use another link";
      primaryAction = onReset;
      break;
    case "unavailable":
      title = "This media is unavailable";
      body = "The source could not be reached, or the file may have moved.";
      guidance = "Check the URL and your connection, then try again.";
      primaryLabel = "Try again";
      primaryAction = onRetry;
      break;
    case "restricted":
      icon = "shield";
      title = "This source restricts downloads";
      body = "This media requires authorization or does not permit downloading.";
      guidance = RESTRICTED_GUIDANCE;
      primaryLabel = "Use another link";
      primaryAction = onReset;
      break;
    case "error": {
      const copy = errorCopy(error);
      title = copy.title;
      body = copy.body;
      guidance = copy.guidance;
      const retryable = error?.retryable ?? false;
      primaryLabel = retryable ? "Try again" : "Use another link";
      primaryAction = retryable ? onRetry : onReset;
      break;
    }
  }

  return (
    <section className="flex flex-col gap-6">
      <PageIntro
        description="Your media stays under your control."
        title="Let’s try another link"
      />
      <div className="flex flex-col items-center gap-4 rounded-lg border border-border bg-surface px-6 py-16 text-center">
        <Icon className="text-text-secondary" name={icon} size={40} />
        <h3 className="text-empty-title font-semibold text-text">{title}</h3>
        <p className="max-w-[640px] text-body text-text-secondary">{body}</p>
        <p className="max-w-[640px] text-label text-text-secondary">{guidance}</p>
        <div className="flex flex-wrap justify-center gap-4">
          <Button className="w-[176px]" onClick={primaryAction}>
            {primaryLabel}
          </Button>
          <Button className="w-[176px]" onClick={onOverview} variant="secondary">
            Back to Overview
          </Button>
        </div>
      </div>
    </section>
  );
}
