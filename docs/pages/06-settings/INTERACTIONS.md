# 06 · Settings — Interactions

| Element | Trigger | Behavior |
|---|---|---|
| Section nav | click | Scrolls right pane; updates active section (no route change) |
| Theme | toggle | Applies immediately + persists (exception to save model) |
| Concurrency | select 1–4 | Dirty until Save; helper text explains effect on speed/bandwidth |
| Default video quality | select | Used as preselection in New Download; never forces a download |
| Default audio format | select | Used as preselection for audio targets |
| Download folder → Change | click | `choose_download_folder`; validates writable + not a file; persists immediately |
| Folder validation failure | picker returns unwritable path | Inline error with the reason; previous folder retained |
| Keep temp files | switch | Dirty until Save |
| Clear temp files | button | Confirm if >100 MB; `clear_temp_files`; toast `3:10102` with bytes freed |
| Notifications / updates / auto-index | switch | Dirty until Save |
| Save | click | `update_settings(patch)`; toast `3:10097`; dirty=false |
| Reset | click | Confirm dialog; restores defaults except folder; requires explicit approve |
| Legal information | link | Opens the legal panel/toast `3:10107` |
| Version | — | `get_app_info`; read-only; copyable |

## Keyboard

| Key | Action |
|---|---|
| `Tab` | Row → control order |
| `Space` | Toggle focused switch |
| `Cmd/Ctrl+S` | Save when dirty |
| `Esc` | Close dialog / clear inline error focus |

## Validation

| Setting | Rule | Failure |
|---|---|---|
| downloadFolder | exists, directory, writable | inline error, keep previous |
| concurrency | integer 1–4 | control constrains input; server re-validates |
| temp retention | one of the allowed options | select only |
| theme | enum | select only |

Server-side validation is authoritative; a rejected patch returns `E_PATH_INVALID` and the UI reverts the optimistic
value with an explanation. No silent failure.

## Edge cases

| Case | Behavior |
|---|---|
| Folder on a removed external drive | Error on save/next download start; banner in status bar |
| User cancels native picker | No change, no error |
| Settings changed while a download is active | Concurrency applies to new scheduling only; active jobs continue |
| Store file corrupted | Fall back to defaults, warn once, do not crash |

## Explicitly not implemented

- No sync of settings, no profiles, no per-source rules, no proxy configuration (would enable bypass; out of scope).
