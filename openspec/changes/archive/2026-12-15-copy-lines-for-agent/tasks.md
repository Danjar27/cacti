# Tasks

## 1. Selection and clipboard data

- [x] 1.1 Define source identity, row coordinates and range handling. Cover single rows, reverse selection, gaps and resets with Bun tests.
- [x] 1.2 Implement the Markdown formatter and assert exact output for the three-line example, detached HEAD, renames, mixed and deleted rows, unknown languages, whitespace and embedded fences.
- [x] 1.3 Bind checkout and comparison metadata to each load. Simulate rapid file and revision changes and verify stale results cannot enable copy.

## 2. Files and shared controls

- [x] 2.1 Add the right-click and keyboard selection menu for plain code and agent Markdown. Test a single immediate clipboard write, success feedback and retry after rejection.
- [x] 2.2 Connect the Files gutter and highlights. Verify click, drag, Shift-click, keyboard selection, Escape and ordinary text copy, including a file ending in a newline.

## 3. Diff views

- [x] 3.1 Map merge chunks to display rows. Add Bun tests for original line offsets, replacements, additions, deletion-only files and unchanged context after edits.
- [x] 3.2 Connect the unified gutter and deleted widgets. Verify copied ranges after scrolling and folding in Files history, commit overlays, Changes and Stashes. Check Escape clears before closing.
- [x] 3.3 Parse hunk coordinates and add selectable numbers. Test omitted counts, empty sides, CRLF and no-newline markers. Verify selection stops at hunk boundaries and staging and unstaging still work.

## 4. Integration checks

- [x] 4.1 Paste excerpts from browser and desktop into a plain-text editor. Check accuracy against the displayed source, narrow layouts, keyboard focus, change colors and unavailable or binary states.
- [x] 4.2 Run `bun run validate` and confirm all checks pass without new warnings.
