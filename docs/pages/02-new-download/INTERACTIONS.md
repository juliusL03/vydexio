# 02 · New Download — Interactions

## Analyze loop

| Step | Trigger | Behavior |
|---|---|---|
| 1 | Type/paste URL | Client trims, checks `http(s)`, enables Analyze |
| 2 | Analyze | Input locks; state `analyzing`; `analyze_url` dispatched |
| 3a | Success | `ready`; tab defaults to the media kind returned; recommended format preselected **but not downloaded** |
| 3b | Restricted | `restricted` state with reason; no retry button |
| 3c | Unavailable | `unavailable`; Retry enabled |
| 3d | Unsupported | `unsupported`; guidance only |
| 3e | Timeout/network | Inline `error` with Retry (retryable=true) |
| 4 | Cancel | Aborts the in-flight request; returns to `idle` with the URL preserved |
| 5 | Analyze another | Allowed; previous result discarded only after the new analysis starts |

## Selection and submission

| Element | Action | Result |
|---|---|---|
| Format row | click / `↑`/`↓` + `Enter` | Selects exactly one; footer updates |
| Video/Audio tab | click | Switches list; selection resets to that tab's default |
| Start download | click | `start_download`; button→loading; on success navigate to Queue and highlight the job |
| Start (double click) | — | Ignored while submitting (no duplicate job) |
| Output filename | not in MVP UI | Engine derives from title; recorded in DB |

## Keyboard

| Key | Action |
|---|---|
| `Enter` in URL field | Analyze |
| `Esc` while analyzing | Cancel |
| `Cmd/Ctrl+V` outside inputs | Focus URL field and paste |
| `↑`/`↓` | Move format selection |
| `Enter` on Start | Submit |

## Clipboard and URL handling

- Paste uses the async Clipboard API; failure is a toast, never a silent no-op.
- Unicode/IDN hosts are allowed but shown punycoded in the source summary tooltip.
- URLs longer than 2048 chars are rejected before IPC.
- A URL with embedded credentials (`user:pass@host`) is rejected client-side and server-side.

## Feedback

- Analysis never opens a dialog.
- Start success → navigate; no toast (the queue row is the feedback).
- Start failure → inline error under the footer with Retry; the selection is preserved.

## Explicitly not implemented

- No browser cookie import, no login wall handling, no header spoofing, no "ignore restriction" control.
- No batch/multi-URL paste in MVP (single URL only).
- No automatic download on paste.
- No format merging UI (video+audio selection) beyond what a single format id expresses.
