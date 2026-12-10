export type WindowPlatform = "macos" | "windows";

/** Tauri's WKWebView reports `Macintosh`; Windows WebView2 reports `Windows`. */
export function detectWindowPlatform(): WindowPlatform {
  if (typeof navigator === "undefined") {
    return "windows";
  }
  return /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) ? "macos" : "windows";
}
