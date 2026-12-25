/** YouTube loads background auth/cookie iframes; never show those in the URL bar. */
export function isDisplayableBrowserUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.hostname === "accounts.youtube.com" || parsed.hostname === "accounts.google.com") {
      return false;
    }
    return !parsed.pathname.includes("RotateCookiesPage");
  } catch {
    return false;
  }
}
