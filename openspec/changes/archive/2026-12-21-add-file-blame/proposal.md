# Proposal

## Why

Cacti is mainly used to verify changes, often made by agents. When reading a file in the Files tab, the reviewer needs to see who last touched each line and when, without leaving the reader.

## What Changes

- The Files tab reader shows a blame column to the left of the code: date and author per line, in coloured blocks grouped by commit, in the style of JetBrains "Annotate".
- Lines not yet committed show as "Uncommitted" in a distinct block.
- The column is on by default. A Settings option turns it off.
- A new backend operation returns blame for one file.

## Capabilities

### New Capabilities
- `file-blame`: per-line authorship and date shown beside a file in the Files tab, with a setting to hide it.

### Modified Capabilities

None.

## Impact

- Backend: `src-tauri/src/git/` (new blame parser), `commands.rs` dispatch arm, generated bindings.
- Frontend: `src/api.ts`, `src/ui/DiffView.tsx` (`Reader` gutter), `src/files/FilesTab.tsx`, `src/settings/`.
- Out of scope: blame in diffs, clicking a block to open the commit, blame at other revisions, ignoring revisions.
