# 01 · Overview — Interactions

## Elements and behavior

| Element | Action | Result | Edge cases |
|---|---|---|---|
| URL input | type | enables Analyze when valid-looking | Whitespace trimmed; >2048 chars rejected inline |
| Paste button | click | reads clipboard, fills input, focuses Analyze | Clipboard denied → toast "Clipboard permission denied", input unchanged |
| Analyze | click / `Enter` | `navigate("/new-download", { url })` | Empty or invalid → inline error, focus stays in input |
| Stat cards | — | not interactive | No hover lift; cursor default |
| Recent row | click | `open_file` (OS default app) | Missing file → row disabled + reason |
| Recent row menu | click | opens `FileActionsMenu` | Only one menu open; `Esc` closes |
| Reveal | menu item | `reveal_in_folder` | Failure → toast with reason |
| Remove from recent | menu item (if present) | removes library row, not the file | Confirm copy states file is kept |
| Open download folder | click | `reveal_in_folder(downloadFolder)` | Folder missing → offer Change folder dialog |
| Storage summary | click | navigates to Settings → storage | — |
| Guest profile | click | navigates to Account & License | — |
| Theme toggle | click | switches theme (dark-only in MVP, disabled with tooltip) | Persisted immediately |
| Notifications | click | opens notification popover (undesigned → empty state) | — |
| Window controls | click | OS window actions | Platform-specific rendering |

## Keyboard

| Key | Context | Action |
|---|---|---|
| `Enter` | URL input | Analyze |
| `Cmd/Ctrl+V` | anywhere except inputs | Paste into quick download and focus it |
| `Cmd/Ctrl+N` | anywhere | Go to New Download |
| `Tab` | — | Sidebar → header → content order |

## Navigation rules

- Nav highlights `Overview` when `location.pathname === "/"`.
- Passing a URL to New Download must not trigger analysis automatically; the user presses Analyze (avoids surprise
  network requests from a hijacked clipboard).

## Feedback

- Analyse handoff: no toast, immediate navigation.
- Open/reveal failures: toast only, never a blocking dialog.
- First run: no modal. The permissions explanation lives inline in the welcome block.

## Explicitly not implemented

- No drag-and-drop of URLs onto the window (not designed).
- No auto-paste on launch (privacy).
- No inline download progress on this page; progress belongs to Queue.
- No "resume interrupted download" prompt here — it appears in Queue.
