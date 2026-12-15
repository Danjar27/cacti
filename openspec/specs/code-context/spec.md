# code-context Specification

## Purpose
Let users share a precise excerpt from a file or diff with a coding agent, including where the code came from.

## Requirements

### Requirement: Select whole lines
Cacti SHALL let users click a line number to select one row and drag or Shift-click to extend the range in either direction in Files, unified diffs and working change hunks. The viewer SHALL highlight the selected rows, keep change markings legible and leave viewer headers unchanged.

#### Scenario: Select backwards
- **WHEN** the user clicks line 14 and Shift-clicks line 12
- **THEN** lines 12 through 14 appear selected in source order

#### Scenario: Selection meets a gap
- **WHEN** the user extends across a collapsed section or another hunk
- **THEN** the selection stops before the gap and excludes hidden lines, headers and other hunks

#### Scenario: Clear the selection
- **WHEN** the user presses Escape with a range active in a diff overlay
- **THEN** the selection and copy action disappear and the overlay stays open

#### Scenario: Keep ordinary actions
- **WHEN** the user selects text normally and uses the system copy command
- **THEN** the clipboard contains the ordinary text selection without added metadata and hunk actions remain available

### Requirement: Copy from a selection menu
Right-clicking selected code or its line numbers SHALL offer "Copy code block" and "Copy for agent". Shift+F10 SHALL open the same menu for a keyboard selection. Escape SHALL dismiss the menu before clearing a selection.

#### Scenario: Copy plain code
- **WHEN** the user chooses "Copy code block"
- **THEN** the clipboard contains the selected source lines in order, without line numbers, diff markers, metadata or Markdown

#### Scenario: No persistent controls
- **WHEN** a block is selected and the menu is closed
- **THEN** the block stays highlighted without any copy button in the header

### Requirement: Copy Markdown immediately
Cacti SHALL write plain-text Markdown to the clipboard on "Copy for agent" without a prompt, added instructions or network transfer. It SHALL include the repository name, filename, repository-relative path, checkout branch or detached HEAD, source, one-based inclusive coordinates and a fenced excerpt containing only selected rows.

#### Scenario: Three lines in Files
- **WHEN** the user copies lines 12 through 14 of src/api.ts at HEAD on main
- **THEN** the result identifies the repository, api.ts, src/api.ts, main, the HEAD revision and lines 12 through 14, followed by those three lines in a TypeScript fence without gutter numbers

#### Scenario: Preserve source text
- **WHEN** a selection includes indentation, blank lines or Markdown fences
- **THEN** the block preserves the content and uses a longer fence than any embedded backtick run, with a language tag when known

#### Scenario: Clipboard refusal
- **WHEN** the clipboard rejects a write
- **THEN** Cacti shows an error and retains the selection for retry, showing success only after a completed write

### Requirement: Identify the displayed comparison
Diff copies SHALL identify the comparison and use a diff fence with one prefix per row (space, minus or plus). They SHALL report separate old and new ranges for the sides represented, including both paths for known renames. The checkout branch SHALL be labeled separately from a historical source.

#### Scenario: Mixed replacement
- **WHEN** a selection covers old lines 8 and 9 removed and new line 8 added in a staged diff
- **THEN** the copy identifies HEAD versus index, old 8 through 9 and new 8, with two minus rows followed by one plus row

#### Scenario: Removed code in history
- **WHEN** a user copies only deleted rows from a commit or stash
- **THEN** the copy identifies that commit or stash by hash and gives only the original line range, even on a detached checkout

#### Scenario: Working tree changes
- **WHEN** the user copies an unstaged diff in either display mode
- **THEN** the source identifies the index versus working tree and each context row appears once

### Requirement: Keep selection tied to displayed content
Cacti SHALL clear the selection when its repository, source, path, display mode or content changes. It SHALL hide the action for unavailable, binary or empty content and while the replacement loads.

#### Scenario: A file changes during a request
- **WHEN** the user switches files and the first file finishes loading last
- **THEN** no action can copy the first file's code with the second file's metadata
