## Context

`FilesTab` holds one selected path (`sel`). Jumps from the search palette, history and blame already go through `select(path)`.

## Decisions

- State is `tabs: {path, pinned}[]` plus `sel`. `select(path, pin)` activates an existing tab, else replaces the unpinned tab, else appends one. Every existing entry point keeps calling `select`, so palette jumps open a preview tab.
- A double click on a tree row calls `select(path, true)`; a tab's own double click pins it.
- ⌘W is a hotkey `closeFile`, dispatched as the `cacti:closeFile` window event like `history`. `FilesTab` listens only while mounted, so other tabs ignore it. The Workspace's default close handling is not touched.
- Tabs are not persisted. `FilesTab` is keyed by project already, so state resets on a project change.
- The strip is a small component in `src/files/FileTabs.tsx`, using existing pill and icon-button tokens, no borders.

## Risks

- A tab whose file disappears on a later commit shows the existing empty-content state.
