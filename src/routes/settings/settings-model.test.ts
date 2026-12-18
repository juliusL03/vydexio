import { describe, expect, it } from "vitest";
import { pickPatch, sameSettings } from "@/routes/settings/settings-model";
import type { Settings } from "@/types/ipc";

const base: Settings = {
  theme: "dark",
  downloadFolder: "/tmp/VYDEXIO",
  concurrency: 2,
  defaultVideoQuality: "ask",
  defaultAudioFormat: "ask",
  keepTempFiles: false,
  autoIndexLibrary: true,
  notifications: true,
  checkUpdates: true,
};

describe("settings model", () => {
  it("detects identical settings", () => {
    expect(sameSettings(base, { ...base })).toBe(true);
  });

  it("emits only changed fields in the patch", () => {
    const patch = pickPatch({ ...base, concurrency: 3, theme: "light" }, base);
    expect(patch).toEqual({ theme: "light", concurrency: 3 });
  });

  it("emits an empty patch when nothing changed", () => {
    expect(pickPatch(base, base)).toEqual({});
  });

  it("includes folder changes", () => {
    const patch = pickPatch({ ...base, downloadFolder: "/tmp/New" }, base);
    expect(patch).toEqual({ downloadFolder: "/tmp/New" });
  });
});
