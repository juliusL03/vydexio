# Playlists — DATA_MAPPING

## SQLite (Rust-owned, ADR-003)
Migration: `src-tauri/src/db/migrations/0003_playlists.sql`

- `playlists(id, name, kind['playlist'|'folder'|'jam'], created_at, updated_at)`
- `playlist_items(id, playlist_id -> playlists.id, library_item_id -> library_items.id, position, added_at, UNIQUE(playlist_id, library_item_id))`

## Tauri commands
- `list_playlists()` -> `Playlist[]`
- `create_playlist({ name, kind })` -> `Playlist`
- `rename_playlist({ id, name })` -> `Playlist`
- `delete_playlist({ id })` -> `{ ok: true }`
- `list_playlist_items({ id })` -> `PlaylistItem[]` (joined with `library_items`)
- `add_to_playlist({ playlistId, libraryItemId })` -> `PlaylistItem`
- `remove_from_playlist({ playlistId, itemId })` -> `{ ok: true }`
- `reorder_playlist_item({ playlistId, itemId, position })` -> `{ ok: true }`

## Frontend
- Route: `/playlists` (`src/routes/playlists/index.tsx`)
- Nav: `src/components/shell/navigation.ts` (Playlists, `list` icon)
- Types: `src/types/ipc.ts` (`PlaylistKind`, `Playlist`, `PlaylistItem`)
- Playback: in-page `<video>` element; source resolved with `convertFileSrc(path)` (same as Library preview). No `open_file` for playback.
- State: React local state + TanStack Query for collections/items/library picker.

## Notes / deviation
- No Figma frame exists for this screen (Figma is source of truth for existing screens). UI uses existing design tokens/components; icons for player controls (`previous/next/shuffle/volume/volume-mute`) were added as local SVGs matching the existing icon style.
