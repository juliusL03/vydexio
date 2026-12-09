# 06 · Settings — Specification

## A. Purpose

Local configuration: where files go, how many download at once, default formats, temp-file policy, and the legal
information the user is entitled to see. No account required; everything applies immediately or on explicit save.

Users: anyone adjusting storage location or behavior. Also the destination when a folder error must be fixed.

Problem solved: downloaders bury important choices (output folder, concurrency) or require a restart.

## B. Figma reference

- Page: `PAGE 05 — Settings & Account`
- Frame: `Settings` — node `3:748` (1440×960)
- Sections: `Page introduction` `3:2007`, `Settings navigation` `3:2010`, `Settings groups` `3:2015`,
  `Settings actions` `3:2087`
- Variants: `Settings — Processing & storage` `3:844`, `Settings — Download folder` `3:1036`,
  `Settings — Saved` `3:1132`, light `3:13044`
- Dialogs/menus: `Change download folder` `3:4941`, `Preference options` `3:13215`

## C. Layout

Two-column inside the content area: a left settings section list (`3:2010`) and a right stack of grouped rows
(`3:2015`), with a sticky action bar (`3:2087`) for Save/Reset.

| Group | Rows |
|---|---|
| Processing | concurrency (1–4), default video quality, default audio format |
| Storage | download folder (with Change), temp-file retention, temp size, clear temp files |
| Behavior | notifications, auto-index library, check for updates |
| About / Legal | version, licenses, legal information, open data folder |

## D. Components

`SettingsNav`, `SettingsGroup`, `SettingRow`, `FolderSetting`, `SettingSwitch`, `SettingSelect`, plus shared
`Button`, `Input`, `Dialog`, `Toast`. See `COMPONENTS.md`.

## E. Data

```ts
interface Settings {
  theme: "dark" | "light" | "system";
  downloadFolder: string;
  concurrency: 1 | 2 | 3 | 4;
  defaultVideoQuality: "best" | "1080p" | "720p" | "ask";
  defaultAudioFormat: "m4a" | "mp3" | "opus" | "flac" | "ask";
  keepTempFiles: boolean;
  autoIndexLibrary: boolean;
  notifications: boolean;
  checkUpdates: boolean;
}
```
Persisted via `tauri-plugin-store` (ADR-004). Changing the download folder does not move existing files.

## F. Interactions

Change folder (native picker → validate → persist), adjust numeric/select settings, toggle switches, save/reset,
clear temp files, open legal info. Validation is immediate for the folder; other changes apply on Save.

## G. States

| State | Figma |
|---|---|
| Default | `3:748` |
| Processing & storage selected | `3:844` |
| Download folder section | `3:1036` |
| Saved | `3:1132`, toast `3:10097` |
| Folder error (not writable) | **not designed** — required inline error |
| Reset confirmation | **not designed** — required confirm |
| Temp cleared | toast `3:10102` |

## H. Integration

| Call | Use |
|---|---|
| `get_settings` | Load |
| `update_settings` | Save patch |
| `choose_download_folder` | Native picker + validation |
| `clear_temp_files` | Managed temp dir only |
| `get_app_info` | Version/OS/arch |
| `get_storage_stats` | Temp + folder sizes |

Events: `settings:changed` → invalidate settings query and any dependent UI (concurrency label, folder path).

## I. Testing

- Unit: validation (concurrency bounds, folder existence), dirty-state computation, reset.
- Component: each row type, saved state, inline folder error, disabled save when unchanged.
- Integration: update folder → job started afterwards writes to the new folder; temp clear reports bytes.
- E2E: change concurrency → save → toast → value persists after restart.

## J. Acceptance criteria

See `ACCEPTANCE_CRITERIA.md`. Summary: every setting persists; the folder is validated before saving; changing it
never moves files; the screen is fully keyboard operable.
