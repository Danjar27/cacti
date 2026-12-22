# Proposal

## Why

Finding something in Cacti means knowing which tab it lives in. Reviewers jump between files, branches, commits and settings constantly; one keyboard-driven search that works from any tab removes the hunting.

## What Changes

- A Spotlight-style palette, opened with ⌘K from any tab, centred in the window over a dimmed backdrop.
- A scope switch in the input row: Everywhere, Files, Settings, Git.
- Files: file names and text inside files, opening the file in the Files tab at the matching line.
- Settings: Settings pages and their options, opening that page.
- Git: branches, commits (by message) and stashes.
- Everywhere: all of the above, grouped by kind.
- Search is limited to the current project.
- A new backend operation searches text in the working tree; another searches commit messages.

## Capabilities

### New Capabilities
- `search-palette`: global, project-scoped search over files, text, settings and Git objects.

### Modified Capabilities

None.

## Impact

- Backend: `src-tauri/src/git/` (text and commit search), `commands.rs` dispatch arms, generated bindings.
- Frontend: `src/api.ts`, `src/hotkeys.ts` (new `search` shortcut), `src/Workspace.tsx`, new `src/search/`, `src/files/FilesTab.tsx` and `src/ui/DiffView.tsx` (open at a line), Branches and Stashes tabs (open an item).
- Out of scope: replace, regex, ignored files, other projects, merge conflicts.
