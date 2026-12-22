## Why

The Files tab shows one file at a time, so comparing or returning to a file means searching for it again. Tabs keep a few files at hand.

## What Changes

- Files open in a tab strip above the reader. A single click shows the file in the preview tab (italic), replacing the previous preview. A double click pins it; the next click opens a new tab.
- A close button on each tab and a rebindable ⌘W shortcut ("Close file") close the active file tab.
- Tabs are flat pills, without borders.
- Open tabs reset when the project changes.

## Capabilities

### New Capabilities
- `file-tabs`: open several files in tabs in the Files tab.

### Modified Capabilities

## Impact

- `src/files/FilesTab.tsx`, a new tab strip component, `src/hotkeys.ts`, `src/Workspace.tsx` (hotkey dispatch).
- No backend change.
