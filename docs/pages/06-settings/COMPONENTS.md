# 06 · Settings — Components

## Page-specific

### `SettingsNav`
- **Figma:** `3:2010`
- **Props:** `{ sections: { id; label; icon? }[]; activeId; onSelect }`
- **Rules:** vertical list, 44px rows, active = `Selection`; scrolls the right pane to the section (anchor, not route).

### `SettingsGroup`
- **Figma:** `3:2015`
- **Props:** `{ title; description?; children }`
- **Rules:** surface panel, 12px radius, 1px border, 24px padding; rows separated by 1px `--color-border`.

### `SettingRow`
- **Props:** `{ label; description?; control: ReactNode; htmlFor?; disabled? }`
- **Rules:** label 14/500, description 12/secondary; control right-aligned; whole row is not clickable unless the
  control is a switch (then label toggles it).

### `FolderSetting`
- **Figma:** `3:1036`, dialog `3:4941`
- **Props:** `{ value: string; onChange: (path) => Promise<void>; error?: string; onClearError }`
- **Rules:** read-only path field + Change button; validation result shown inline; never accept a path typed manually
  in MVP (picker only).

### `SettingSwitch` / `SettingSelect`
- Wrappers over shared `Switch` and `Select`; no local state — value + onChange only.

### `SettingsActions`
- **Figma:** `3:2087`
- **Props:** `{ dirty: boolean; saving: boolean; onSave; onReset }`
- **Rules:** Save disabled when not dirty or while saving; Reset requires confirmation; sticky at the bottom of the pane.

## Shared components used

`Button` (`Primary`, `Secondary`, `Danger`), `Input`, `Switch`, `Select`, `Dialog`, `Toast`, `Icon`.

## Composition

```
SettingsPage
├── SettingsNav
├── SettingsGroups
│   ├── SettingsGroup (Processing)
│   ├── SettingsGroup (Storage) → FolderSetting, SettingSwitch, ClearTempButton
│   ├── SettingsGroup (Behavior)
│   └── SettingsGroup (About & Legal)
└── SettingsActions (sticky)
```

## Constraints

- No per-setting autosave except the theme toggle and view preferences (documented exception).
- No "Apply and restart" flows — every setting takes effect live.
- No duplicate of the download-folder control outside this page; other pages link here.
