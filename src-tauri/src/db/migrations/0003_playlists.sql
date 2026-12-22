-- 0003_playlists.sql — local playlists/folders/jams and playback collections.
-- Forward-only; never edit after shipping.

CREATE TABLE playlists (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('playlist', 'folder', 'jam')),
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX idx_playlists_kind ON playlists(kind, updated_at DESC);
CREATE INDEX idx_playlists_updated ON playlists(updated_at DESC);

CREATE TABLE playlist_items (
  id              TEXT PRIMARY KEY,
  playlist_id     TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  library_item_id TEXT NOT NULL REFERENCES library_items(id) ON DELETE CASCADE,
  position        INTEGER NOT NULL,
  added_at        INTEGER NOT NULL,
  UNIQUE (playlist_id, library_item_id)
);
CREATE INDEX idx_playlist_items_order ON playlist_items(playlist_id, position ASC);
CREATE INDEX idx_playlist_items_library ON playlist_items(library_item_id);
