# Design

- **Palette** lives in `Workspace`, which already owns the tab, hotkeys and Settings dialog, so it is available on every tab and bound to that tab's project. New hotkey `search` (`Meta+K`).
- **Instant sources** (file names, settings, branches, stashes) load when the palette opens and filter in memory. Files reuse `getTreeFiles` and the hidden-path filter; settings come from a static list of pages and options in `src/settings/`.
- **Slow sources** (text, commit messages) call the backend after a short debounce, from two characters. `git grep -F -i -I --untracked` (capped at 200 hits) and `git log --all -i -F --grep` (capped at 50). A stale response is dropped.
- **Opening** goes through `Workspace`: a `jump` target `{ tab, path, line }` is passed to the Files tab like the existing `reveal` for commits. `Reader` scrolls to and marks the line. Branch and commit results reuse `setLogBranch` and `useReveal`. Settings reuse the `cacti:settings` event with a section.
- **Keyboard**: ↑↓, Enter, Tab (cycle scope), Escape. Results are one flat list for navigation, grouped by kind for display.
