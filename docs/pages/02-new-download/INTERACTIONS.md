# 02 · New Download — Interactions

## Analyze loop

| Step | Trigger | Behavior |
|---|---|---|
| 1 | Type/paste URL | Client trims, checks `http(s)` + credentials, enables Analyze |
| 2 | Analyze | Input locks; state `analyzing`; `analyze_url` dispatched with a request id |
| 3a | Success | `ready`; tab defaults to the media kind returned; recommended format preselected **but not downloaded** |
| 3b | Restricted | `restricted` state with reason carried in state; no retry button |
| 3c | Unavailable | `unavailable`; Try again re-runs the analysis |
| 3d | Unsupported | `unsupported`; guidance only |
| 3e | Timeout/network | Inline `error` with Try again when `retryable` |
| 4 | Cancel | Invalidates the request id; returns to `idle` with the URL preserved. A late reply is ignored |
| 5 | Analyze another link | Secondary action on the ready state; returns to `idle` with the URL preserved |

## Selection and submission

| Element | Action | Result |
|---|---|---|
| Format row | click / `↑`/`↓` + `Enter` | Selects exactly one; footer updates |
| Video/Audio tab | click | Switches list; selection resets to that tab's default |
| Start download | click / `Enter` | `start_download`; button→loading; on success navigate to `/queue?job=<id>` |
| Start (double click) | — | Ignored while submitting (guard + `submitting` state; no duplicate job) |
| Change location | click | Native folder picker; persists `settings.downloadFolder` |
| Output filename | — | Read-only `<title>.<ext>` in the save footer; sent as `outputName`, Rust re-derives the stored title |

## Keyboard

| Key | Action |
|---|---|
| `Enter` in URL field | Analyze |
| `Esc` while analyzing | Cancel |
| `Cmd/Ctrl+V` outside inputs | Focus URL field and paste |
| `↑`/`↓` | Move format selection (native radio group) |
| `Enter` on Start | Submit |

## Clipboard and URL handling

- Paste uses the async Clipboard API; failure is a toast, never a silent no-op.
- Unicode/IDN hosts are allowed but shown punycoded in the source summary tooltip.
- URLs longer than 2048 chars are rejected before IPC.
- A URL with embedded credentials (`user:pass@host`) is rejected client-side and server-side.
- Private/local hosts are rejected by `url_policy.rs` with `E_BLOCKED_HOST`; no request is made.

## Feedback

- Analysis never opens a dialog. A polite live region announces analyzing / ready / failure.
- Start success → navigate; no toast (the queue row is the feedback).
- Start failure → inline error in the save footer **and** a danger toast; the selection is preserved and Download is the
  retry. No separate Retry button.
- The queue highlight from `?job=` is deferred to Sprint 9; the row itself confirms the job.

## Explicitly not implemented

- No browser cookie import, no login wall handling, no header spoofing, no "ignore restriction" control.
- No batch/multi-URL paste in MVP (single URL only).
- No automatic download on paste.
- No format merging UI (video+audio selection) beyond what a single format id expresses.
