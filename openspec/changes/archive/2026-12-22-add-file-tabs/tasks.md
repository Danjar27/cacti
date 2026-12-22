## 1. Tabs

- [x] 1.1 Add tab state and `select(path, pin)` to `FilesTab`; double click on tree and result rows pins
- [x] 1.2 Add `FileTabs` strip (flat pills, italic preview, close button)

## 2. Close shortcut

- [x] 2.1 Add the `closeFile` hotkey (⌘W, "Close file", Project) and dispatch it in `Workspace`
- [x] 2.2 Close the active tab on `cacti:closeFile` and activate the neighbour

## 3. Verify

- [x] 3.1 `bun run validate`; check single click, double click, ⌘W and close button in the browser
