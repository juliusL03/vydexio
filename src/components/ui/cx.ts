/** Joins class names, dropping falsey entries. Variants stay plain strings. */
export function cx(...parts: ReadonlyArray<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
