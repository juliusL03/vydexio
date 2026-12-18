import { describe, expect, it } from "vitest";
import {
  LOCAL_ENTITLEMENT,
  diagnosticsString,
  displayedFeatureLabels,
  displayOs,
  planPresentation,
} from "@/routes/account-license/account-model";

const FEATURE_LABELS = [
  "Supported direct-media downloads",
  "Download queue and local history",
  "Local media library",
  "No payment details required",
];

describe("account model", () => {
  it("uses the approved local entitlement value", () => {
    expect(LOCAL_ENTITLEMENT).toEqual({
      plan: "free",
      status: "local",
      features: { maxConcurrent: 4, audioConversion: true, bulkActions: false },
    });
  });

  it("maps free/local to the designed plan copy", () => {
    expect(planPresentation(LOCAL_ENTITLEMENT)).toEqual({
      title: "Free initial experience",
      badgeLabel: "Active",
      headline: "Everything you need to begin.",
    });
  });

  it("shows only feature rows the entitlement supports", () => {
    expect(displayedFeatureLabels(LOCAL_ENTITLEMENT)).toEqual(FEATURE_LABELS);

    const limited = displayedFeatureLabels({
      ...LOCAL_ENTITLEMENT,
      features: { ...LOCAL_ENTITLEMENT.features, maxConcurrent: 1 },
    });
    expect(limited).not.toContain("Download queue and local history");

    const withBulk = displayedFeatureLabels({
      ...LOCAL_ENTITLEMENT,
      features: { ...LOCAL_ENTITLEMENT.features, bulkActions: true },
    });
    expect(withBulk).toEqual(FEATURE_LABELS);
    expect(withBulk.join(" ")).not.toMatch(/bulk/i);
  });

  it("formats a single-line diagnostics string", () => {
    expect(displayOs("macos")).toBe("macOS");
    expect(diagnosticsString({ version: "0.1.0", os: "macos", arch: "aarch64" })).toBe(
      "0.1.0 · macOS · aarch64",
    );
  });
});
