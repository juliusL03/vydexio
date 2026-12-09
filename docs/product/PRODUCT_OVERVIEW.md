# Product Overview — Vydexio

## 1. Vision

A calm, professional desktop application that turns a media link into a clean, organized local file —
without ads, browser extensions, or sketchy download sites. Vydexio is a **local-first media workspace**:
paste a link, inspect what is actually downloadable, choose a format, and keep the result organized in one
place you own.

The visual language is deliberately quiet: dark, dense, keyboard-friendly, closer to a professional editor
than to a consumer downloader.

## 2. Problem statement

Downloading a legitimate media file is unnecessarily bad:

- Browser downloads lose context — no queue, no history, no organization.
- Downloader websites are ad-heavy, opaque about formats, and often bundled with unwanted software.
- Existing desktop tools expose raw formats and codecs with no guidance, and dump files into arbitrary folders.
- Users cannot tell *why* a link failed (unsupported, unavailable, permission-restricted), so they retry blindly.

Vydexio addresses this with a guided analyze → choose → download → organize loop and honest state reporting.

## 3. Target users

| Segment | Need |
|---|---|
| Individual creators/researchers | Save reference media from permitted sources, keep it organized |
| Privacy-conscious desktop users | Local-only tooling; no account required for core use |
| Power users managing large libraries | Queue control, resumable downloads, filtering, search |
| Small teams (later) | Shared conventions, license management (post-MVP) |

## 4. Core features (as designed in Figma)

1. **Overview** — workspace status, quick paste-to-download, summary counters, recent activity.
2. **New Download** — paste/analyze a direct media link; view video format options or audio-conversion options.
3. **Download Queue** — active/waiting/paused items, per-item and bulk actions, pause/resume/cancel/clear.
4. **Download History** — searchable, filterable, sortable record of every attempt with outcomes.
5. **Media Library** — local files in grid or list view, search, type filters, file actions, local preview.
6. **Settings** — processing & storage, download folder, temporary-file handling, legal information.
7. **Account & License** — local/guest state today; license architecture for future plans.
8. **Future Pricing** — Monthly / Yearly / Lifetime concepts and billing management, explicitly *not* in MVP.

## 5. MVP scope

**In scope**

- Accept `http(s)` direct media URLs and sources that explicitly permit downloading.
- Analyze a link: title, source, duration, size, available formats; detect unsupported/unavailable/restricted links.
- Video: pick a format/quality and download. Audio: extract/convert to a chosen audio format (FFmpeg).
- Persistent queue with concurrency limit, pause/resume (where the source supports range requests), cancel, retry.
- History of attempts with status, size, duration and error reasons.
- Media Library indexing of downloaded/local files, grid + list, search, type filter, open/reveal/delete.
- Settings persisted locally; downloads folder selection with validation.
- Local SQLite persistence; app usable fully offline after download.
- macOS and Windows builds, packaged with a signed-update-ready configuration.

**Explicitly out of scope for MVP**

- Accounts, sign-in, cloud sync, subscriptions, payments, license enforcement.
- DRM-protected content, authenticated/private content, geo-restricted content, paywalled content.
- Site-specific scraping beyond what the authorized downloader engine supports.
- Torrents, live stream recording, screen capture, browser integration.
- Mobile apps.

## 6. Future direction (commercial, not MVP)

- Free tier with core downloads.
- **Pro Monthly** and **Pro Yearly** subscriptions; **Lifetime** license.
- Billing management, invoices, device limits, license activation/refresh.
- The Figma file already contains Pricing and Account screens marked *concept / coming soon*; they are
  documented as **future**, and must not ship as functional payment flows in the MVP.

## 7. Non-goals (permanent)

- Bypassing DRM, access controls, authentication, or paywalls.
- Circumventing geographic or platform restrictions.
- Republishing or redistributing downloaded media; Vydexio is a local personal tool.
- Scraping user credentials or browser cookies.
- Telemetry or analytics by default. If ever added, it must be opt-in and documented.

## 8. Platform requirements

| Requirement | macOS | Windows |
|---|---|---|
| OS | macOS 12+ (Apple Silicon + Intel builds) | Windows 10 1809+ / Windows 11 |
| Runtime | Bundled `.app` in `.dmg` | `.msi`/`.exe` (NSIS or WiX), WebView2 runtime |
| Architecture | `aarch64-apple-darwin`, `x86_64-apple-darwin` | `x86_64-pc-windows-msvc` (+ arm64 later) |
| Signing | Developer ID + notarization | Authenticode certificate |
| Permissions | Filesystem access via user-selected folders only | Same |

Development prerequisites (currently missing on this machine): Rust toolchain, FFmpeg, Node LTS, Python 3.12.
See `docs/PROJECT_STATUS.md` → Blockers.

## 9. Product limitations (must be visible in UI, not hidden)

- Only links the engine can legally and technically resolve are supported.
- Some sources rate-limit or disallow automated access; Vydexio reports "permission restricted" rather than retrying.
- Resume requires server support for HTTP range requests; otherwise the file restarts.
- Audio conversion is lossy when converting lossy sources; the UI must not imply otherwise.
- Local files can disappear outside the app; the library must detect and mark missing files.
- No cloud backup: the library is only as safe as the user's disk.
