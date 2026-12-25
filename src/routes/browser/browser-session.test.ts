import { beforeEach, describe, expect, it } from "vitest";
import {
  getBrowserSessionRecord,
  getLastBrowserUrl,
  isLatestBrowserMount,
  nextBrowserMount,
  setBrowserSessionRecord,
  setLastBrowserUrl,
} from "./browser-session";

describe("browser-session", () => {
  beforeEach(() => {
    setBrowserSessionRecord(null);
    setLastBrowserUrl("https://www.youtube.com");
  });

  it("tracks the current mount so stale StrictMode cleanups are ignored", () => {
    const first = nextBrowserMount();
    expect(isLatestBrowserMount(first)).toBe(true);
    const second = nextBrowserMount();
    expect(isLatestBrowserMount(first)).toBe(false);
    expect(isLatestBrowserMount(second)).toBe(true);
  });

  it("remembers the URL and preservation flag across route changes", () => {
    setLastBrowserUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    setBrowserSessionRecord({ session: "mount-1", preserved: true });

    expect(getLastBrowserUrl()).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(getBrowserSessionRecord()).toEqual({ session: "mount-1", preserved: true });

    setBrowserSessionRecord({ session: "mount-2", preserved: false });
    expect(getBrowserSessionRecord()).toEqual({ session: "mount-2", preserved: false });
  });
});
