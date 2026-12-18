# Security

## Threat model

| # | Threat | Vector | Control | Residual risk |
|---|---|---|---|---|
| T1 | Command injection | Crafted URL/filename reaching a shell | No shell anywhere; `argv` arrays only; no `shell` plugin; filenames sanitized in Rust **and** engine | Low |
| T2 | Path traversal / arbitrary write | `../` in filename, symlinked output dir | Rust containment check on canonicalized paths; engine writes only to passed dirs; reject `..`, absolute names, reserved Windows names (`CON`, `NUL`, …) | Low |
| T3 | SSRF | URL resolving to `127.0.0.1`, `10/8`, `169.254/16`, `::1`, `.local`, metadata IPs | Resolve host in Rust, reject private/loopback/link-local/ULA; re-check after redirects at the engine | Medium (DNS rebinding) — mitigated by post-redirect checks |
| T4 | Malicious media file | Downloaded file exploits a decoder | App never decodes media itself; previews use OS default player or a sandboxed surface; no auto-execute | Medium — inherent to media |
| T5 | Engine impersonation | Rogue process on stdin/stdout | Engine is spawned by Rust with a fixed path; handshake requires a per-launch random token passed via env | Low |
| T6 | Rogue local IPC caller | Another local app invoking commands | Tauri IPC is not exposed over the network; no HTTP listener exists | Low |
| T7 | Supply chain | Malicious npm/pip/crate | Lockfiles, pinned versions, `pnpm audit`/`pip-audit`/`cargo audit` in CI, Dependabot-style review | Medium |
| T8 | Update hijack | Forged update binary | Signed updater artifacts; verification fails closed | Low |
| T9 | Data exposure in logs | Full URL with tokens, local paths | Logging policy: URLs reduced to scheme+host; paths only at debug; no cookies/tokens ever | Low |
| T10 | Legal/reputational | Downloading protected content | Refusal rules (DRM/auth/geo/paywall), documented non-goals, no bypass code paths | Medium — product policy, not technical |

## Non-bypass policy (enforced, not aspirational)

`engine/vydexio_engine/policy.py` must classify before attempting:

| Condition | Result |
|---|---|
| DRM-protected (`need DRM`, Widevine/PlayReady/FairPlay) | `E_DRM` → "Permission restricted" |
| Authentication/cookie required | `E_AUTH_REQUIRED` → "Permission restricted" |
| Geo-blocked | `E_GEO_BLOCKED` → "Unavailable in this region" |
| Paywalled | `E_PAYWALL` → "Permission restricted" |
| Not a media page, no formats | `E_NO_FORMATS` → "Unsupported link" |

No cookie-jar import, no credential prompts, no proxy rotation, no header spoofing to defeat access control.
If a source requires these, the answer is "not supported".

## Tauri capability allowlist

Granted in `src-tauri/capabilities/default.json`:

- `core:default`, `core:event:default`, `core:window:default` (minimal window controls used by the header)
- `dialog:allow-open` scoped to folder selection only
- `fs` — **not** granted to the frontend; file IO happens through Rust commands
- `opener:allow-open-path` restricted to paths returned by `library`/`history` commands
- `store:default`, `updater:default`, `notification:default`, `process:allow-restart` (after update)
- **Not installed:** `shell`, `http`, `websocket`, arbitrary `fs`.

Content Security Policy in `tauri.conf.json`: `default-src 'self'`; no remote script origins; images limited to
`self`, `asset:`, and `https://i.ytimg.com`-class thumbnail hosts (explicit allowlist, added per source).

## Secret handling

- No third-party API keys in the MVP.
- Figma OAuth credentials live in OpenCode's credential store, never in the repo. `opencode.json` contains only the URL.
- Future license/billing tokens: OS keychain (`keyring`), never the prefs JSON, never SQLite in plaintext.
- Crash reports disabled by default; if added, they must redact paths and URLs.

## Filesystem rules

- Only two writable roots: the user-selected download folder and the app-managed temp folder.
- Atomic writes: the engine stages the payload in a hidden `.vydexio-<jobId>` directory inside the destination
  folder, `fsync`s it, verifies size, then renames it into place. Never expose partial files as complete. Staging
  directories are removed on cancel/failure and swept on startup after a crash.
- Deleting a file requires an explicit confirm and uses the OS trash (`trash` crate), not `unlink`.
- Symlinks: refuse to follow a symlinked output directory outside the approved root.

## Logging

Levels: `error` (actionable failures), `warn` (degraded, retries), `info` (state transitions), `debug` (paths, args).
Never log: full URLs with query strings, headers, cookies, file contents, user identifiers.
Engine logs go to **stderr** only — stdout is protocol data (ADR-002).

## Licensing and distribution

- `yt-dlp` — Unlicense. Use restricted to authorized content.
- FFmpeg — **LGPL build** preferred (ADR-009); ship `LICENSE` texts and a build-provenance note. GPL builds
  impose broader obligations; do not ship one without review. The current notice/provenance is
  `src-tauri/licenses/THIRD_PARTY_NOTICES.md`; no FFmpeg binary is bundled in private builds.
- Python runtime inside the sidecar carries the PSF license; include notices in the bundle's `licenses/`.
- App iconography and wordmark originate from the project's Figma file — owned by the project.

## Pre-ship checklist

- [ ] SSRF tests for IPv4/IPv6/redirect/hostname edge cases
- [ ] Path traversal fuzz on filenames and format IDs
- [ ] Capability diff review (nothing beyond the list above)
- [ ] `cargo audit`, `pnpm audit`, `pip-audit` clean
- [ ] Updater signature verification proven with a deliberately corrupted artifact
- [ ] Refusal matrix verified against a DRM sample, an auth-only sample, and a geo-blocked sample
