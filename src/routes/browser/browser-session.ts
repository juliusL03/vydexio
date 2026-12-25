/**
 * Module-scoped state for the native child webview, which outlives React route
 * changes. When the user presses Analyze and returns from New Download, the
 * webview is hidden rather than closed so it resumes at the exact same page
 * (no reload back to YouTube home).
 */

export type BrowserSessionRecord = {
  readonly session: string;
  readonly preserved: boolean;
};

let record: BrowserSessionRecord | null = null;
let lastUrl: string | null = null;
let mountCounter = 0;

export function getBrowserSessionRecord(): BrowserSessionRecord | null {
  return record;
}

export function setBrowserSessionRecord(next: BrowserSessionRecord | null): void {
  record = next;
}

export function getLastBrowserUrl(): string | null {
  return lastUrl;
}

export function setLastBrowserUrl(url: string): void {
  lastUrl = url;
}

/** Identifies the current React mount so stale StrictMode cleanups are ignored. */
export function nextBrowserMount(): number {
  mountCounter += 1;
  return mountCounter;
}

export function isLatestBrowserMount(id: number): boolean {
  return id === mountCounter;
}
