# 10 · Browser — Specification

## A. Purpose

A dedicated in-app browsing surface for finding YouTube links and sending them to the existing New Download flow.
No download or bypass logic lives on this page: the user explicitly presses **Analyze** to hand off the current URL.

## B. Figma reference

None. Spec-driven addition recorded in ADR-016 using existing design tokens/components; sidebar entry uses the shared
`link` icon.

## C. Layout & behavior

- Sidebar: first primary nav item `Browser` (`/browser`), above Overview; header title `Browser`.
- No page intro heading/subtitle: `BrowserPanel` fills the available page height.
- `BrowserPanel` (flex-1, full available height):
  - Toolbar: Back, Forward, Reload, YouTube Home, editable current-URL address bar with Go, and primary **Analyze**.
  - Viewport: Tauri child webview (`youtube-browser`) loaded with `https://www.youtube.com`, bounds clamped to the
    scroll container so it never paints over shell chrome. Web/preview mode shows a placeholder with the address bar.
  - URL updates via main-frame `browser://navigated` events plus ~1s `browser_get_url` polling for SPA navigation;
    background auth/cookie iframe URLs (`accounts.youtube.com`, `accounts.google.com`, `RotateCookiesPage`) are ignored,
    and the address bar syncs unless the user is editing.
  - **Analyze** navigates to `/new-download?url=<encoded current URL>`, which auto-analyzes using the existing flow.
    The native webview is hidden (not closed) on that transition; returning to `/browser` calls `browser_resume` and
    restores the same page without reloading, transferring Rust session ownership to the new mount.

## D. States

- Loading: controls disabled until `browser_open` resolves; "Loading browser…" placeholder.
- Ready: controls enabled; Analyze enabled when current URL is a valid http(s) link.
- Error: action-specific toast with the Rust error description (e.g. "Could not go back", "Could not reload").
- Unmount: `browser_close` with the mount's session token; stale cleanups are ignored by Rust.

## E. IPC contract

All `browser_*` Tauri commands take a single `args` object (wrapped as `{ args }` by `src/lib/ipc.ts`) with camelCase fields
and return `AppError` on failure. `browser_resume` returns a boolean indicating whether an existing webview was resumed.
Bounds payloads include `innerHeight` (`window.innerHeight`) so Rust can compensate for
WebKit's DOM inset below the macOS title bar and keep the child webview below the toolbar. Rust logs raw webview errors
to stderr as `[browser] <step>: <detail>` while the UI shows a user-safe message.

## F. Security constraints

Only http/https navigation is allowed in the child webview. Main-app CSP is unchanged, and the child webview has no
Tauri capabilities. No DRM/auth/geo/paywall circumvention; downloads stay behind New Download's guarded flow.
