## 1. Tokens

- [x] 1.1 Add shape, state and `neutral-container-low` tokens to `theme.css`; swap in Figtree and drop Geist and Space Grotesk. Verify: `bun run typecheck` and the app renders in the new face
- [x] 1.2 Apply `palettes.css` to the theme files, adding `deep-dark.css`, and set the lane colors. Verify: the design tokens story in all eight theme and mode pairs
- [x] 1.3 Add a test that reads every theme file and checks the 4.5:1 text and 1.15:1 panel floors. Verify: it passes, and fails when a value is broken on purpose

## 2. Shared components

- [x] 2.1 `Button` (primary, secondary, danger, quiet; icon and small sizes) and `Field`, with stories for every state. Verify: stories match the mockup's Parts section
- [x] 2.2 `Nav` (horizontal and vertical) and `Row` with the current and selected states, and stories. Verify: a story with a hovered row beside a selected one shows the gap
- [x] 2.3 `Pane`, `Popover`, `Modal`, `Banner` and `Tile`, with stories. Verify: stories in all four themes
- [x] 2.4 Rebuild `Select`, `ContextMenu`, `Dialog`, `Checkbox`, `SearchField`, `DiffOverlay` and `FileTree` on them. Verify: existing stories and tests pass

## 3. Views

- [x] 3.1 Window: project tabs, header, status bar, project menu, Open in, update button, operation banner, project picker. Verify: App story, terminal toggle uses the current state
- [x] 3.2 Branches: tree, log at the 36px pitch, commit details, columns menu, rebase dialog. Verify: `graphPaths` tests, and graph lines are unbroken in the LogTable story
- [x] 3.3 Changes and stashes, including diff hunks and the commit panel. Verify: their stories in dark and light
- [x] 3.4 Files: tree, file tabs, history, blame gutter. Verify: FilesTab, FileTabs and HistoryPanel stories
- [x] 3.5 Settings, with the theme selector as tiles, and the search palette. Verify: arrow keys move between tiles, and the choice survives a reload
- [x] 3.6 Terminal and console drawers. Verify: terminal colors follow a theme change

## 4. Enforcement

- [x] 4.1 Biome rule rejecting raw buttons, inputs, corner, border and shadow classes outside `frontend/ui/`. Verify: a planted violation fails `bun run lint`
- [x] 4.2 Remove unused strings from `styles.ts` and update the styling notes in `AGENTS.md`. Verify: `bun run knip` and `bun run validate` pass
- [x] 4.3 Review every view in all eight theme and mode pairs in the App and view stories. Verify: screenshots beside the mockup
