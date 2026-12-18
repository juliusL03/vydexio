import type { AppInfo, Entitlement } from "@/types/ipc";

/** The MVP entitlement is derived locally. No token, account, or network call. */
export const LOCAL_ENTITLEMENT: Entitlement = {
  plan: "free",
  status: "local",
  features: {
    maxConcurrent: 4,
    audioConversion: true,
    bulkActions: false,
  },
};

export const DISABLED_REASONS = {
  signIn: "Accounts are not available yet",
  activate: "License activation is planned for a future release. Nothing to activate today.",
  manageSubscription: "Subscriptions do not exist in this local build.",
} as const;

export const ASSURANCE_POINTS = [
  "Your media stays yours. VYDEXIO does not bypass DRM, authentication, or source download restrictions.",
] as const;

export interface PlanPresentation {
  readonly title: string;
  readonly badgeLabel: string;
  readonly headline: string;
}

/** Pro/expired shapes stay typed for later milestones; they are not designed or sold yet. */
export function planPresentation(entitlement: Entitlement): PlanPresentation {
  if (entitlement.plan === "pro") {
    return {
      title: "Paid plan",
      badgeLabel: entitlement.status === "expired" ? "Expired" : "Active",
      headline: "Your plan is ready.",
    };
  }
  return {
    title: "Free initial experience",
    badgeLabel: "Active",
    headline: "Everything you need to begin.",
  };
}

/**
 * Only rows the current entitlement actually supports are returned. Bulk
 * actions are deliberately absent while `bulkActions` is false; audio
 * conversion is offered by New Download, not advertised as an account feature.
 */
export function displayedFeatureLabels(entitlement: Entitlement): string[] {
  const labels: string[] = ["Supported direct-media downloads"];
  if (entitlement.features.maxConcurrent >= 2) {
    labels.push("Download queue and local history");
  }
  labels.push("Local media library");
  if (entitlement.plan === "free" && entitlement.status === "local") {
    labels.push("No payment details required");
  }
  return labels;
}

export function displayOs(os: string): string {
  if (os === "macos") return "macOS";
  if (os === "windows") return "Windows";
  if (os === "linux") return "Linux";
  return os;
}

/** One line, no file paths, no device name — safe to paste into a support note. */
export function diagnosticsString(info: AppInfo): string {
  return `${info.version} · ${displayOs(info.os)} · ${info.arch}`;
}
