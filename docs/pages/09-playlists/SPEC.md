# Playlists — SPEC

## Intent
A local-media playback page. Users create collections (Playlist / Folder / Jam), add items from the Media Library, and play them inside Vydexio.

## Layout (spec-driven; uses existing shell/tokens/components)
- Page header: title "Playlists", subtitle, actions: `New folder`, `New jam`, `New playlist`.
- Body: two-column panel inside page content.
  - Left (280px): "Your collections" list. Each row shows kind icon, name, kind label, item count. Selected row uses `selection` background.
  - Right (flex): selected collection header (kind, name, track count, `Play`, `Add tracks`, overflow menu with Rename/Delete) + track list + player bar.
- Track list row: play/pause button, title + container/missing state, media kind, duration, remove action.
- Player bar (bottom of right panel): now-playing title/state; controls `shuffle`, `previous`, `play/pause`, `next`; seek range + elapsed/total; mute + volume range. A single `<video>` element provides in-app playback (hidden for audio, visible for video).

## Behavior
- Create/rename/delete collections of kind `playlist | folder | jam`.
- "Jam" is a local temporary session queue (no social/network sync).
- Add tracks from local Library items (picker dialog with search). Missing library items cannot be added.
- Play starts selected track and sets an in-app queue from the collection's playable (non-missing) items.
- Auto-continue: on `ended`, advance to next track in queue order; stop at end of list.
- Shuffle: toggles shuffled queue order while keeping the current track.
- Previous: restart current track if > 3s elapsed, else go to previous.
- Next: advance; if at end, stop.
- Mute/volume: volume range 0–1; mute toggles output.
- Progress: seekable range bound to media duration; elapsed/total shown.
- Playback is in-app only. `open_file` is not used for playback.

## Acceptance criteria
- [x] User can create playlist/folder/jam, rename, delete.
- [x] User can add/remove library items to a collection.
- [x] Playing a list continues to the next track automatically.
- [x] Controls work: shuffle, previous, play/pause, next, mute, volume, seek/progress, elapsed/total.
- [x] Audio/video plays inside Vydexio via webview media element (`convertFileSrc` path).
- [x] Missing-file items are blocked from playback and shown as missing.
- [x] Typecheck + tests + cargo fmt/clippy/test pass.
- [ ] Manual desktop QA: real audio playback, real video playback, seek, shuffle, next/prev, mute/volume, missing-file behavior, end-of-list stop.
