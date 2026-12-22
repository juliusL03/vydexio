# Playlists — STATES

| State | Behavior |
|---|---|
| Loading collections | "Loading…" text in collections panel. |
| No collections | Empty message in collections panel; user can create playlist/folder/jam. |
| Collection selected, no tracks | Empty state with "Add from library" action. |
| Collection selected, has tracks | Track list rendered; Play starts from first playable track. |
| Nothing playing | Player bar shows "Nothing playing / Pick a playlist and press Play". |
| Playing audio | Audio plays via hidden media element; controls/progress update. |
| Playing video | Video renders in player bar area and plays in-app. |
| Paused | Play/pause shows play; media paused. |
| Track missing | Row marked "Missing on disk"; play/add blocked for missing library item. |
| End of list | Playback stops at final track end (no wrap). |
| Playback error | Toast "This file can't be played in-app." and player stops. |
| Add dialog empty library | Message prompts user to download media first. |
