/**
 * `3:1233` — 30px/600 headline and one 14px `Secondary` line, 8px gap. Shared by
 * the normal and first-run variants.
 */
export function Welcome() {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-h1 font-semibold text-text">Your media, ready when you are.</h2>
      <p className="text-body text-text-secondary">
        Download and organize your media from supported sources, all in one place.
      </p>
    </div>
  );
}
