import type { Settings, SettingsPatch } from "@/types/ipc";

export function pickPatch(draft: Settings, saved: Settings): SettingsPatch {
  const patch: SettingsPatch = {};
  if (draft.theme !== saved.theme) patch.theme = draft.theme;
  if (draft.downloadFolder !== saved.downloadFolder) patch.downloadFolder = draft.downloadFolder;
  if (draft.concurrency !== saved.concurrency) patch.concurrency = draft.concurrency;
  if (draft.defaultVideoQuality !== saved.defaultVideoQuality)
    patch.defaultVideoQuality = draft.defaultVideoQuality;
  if (draft.defaultAudioFormat !== saved.defaultAudioFormat)
    patch.defaultAudioFormat = draft.defaultAudioFormat;
  if (draft.keepTempFiles !== saved.keepTempFiles) patch.keepTempFiles = draft.keepTempFiles;
  if (draft.autoIndexLibrary !== saved.autoIndexLibrary)
    patch.autoIndexLibrary = draft.autoIndexLibrary;
  if (draft.notifications !== saved.notifications) patch.notifications = draft.notifications;
  if (draft.checkUpdates !== saved.checkUpdates) patch.checkUpdates = draft.checkUpdates;
  return patch;
}

export function sameSettings(a: Settings, b: Settings): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
