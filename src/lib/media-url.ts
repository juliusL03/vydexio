const MAX_URL_LENGTH = 2048;

/** Immediate feedback only; the engine remains the validation authority. */
export function validateMediaUrl(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > MAX_URL_LENGTH) {
    return `Links must be ${MAX_URL_LENGTH} characters or fewer.`;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "Enter a full link that starts with http:// or https://.";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "Only http:// and https:// links are supported.";
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return "Links with a username or password are not supported.";
  }
  return null;
}
