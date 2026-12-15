# Proposal

## Why

Pasting code into a coding agent loses the file location and Git revision. In a diff, a removed line can even look like current code.

## What Changes

- Select a range of whole lines in Files, unified diffs and individual working change hunks.
- Right-click a highlighted block to choose "Copy code block" for plain code or "Copy for agent" for Markdown. Keep the header unchanged. Keep ordinary text copy and staging controls intact.
- Copy Markdown immediately with the repository, filename, relative path, branch or detached HEAD, source, line numbers and selected code. Preserve old and new coordinates for diffs.
- Leave instructions to the destination tool. Cacti only writes to the clipboard.

## Capabilities

### New Capabilities

- `code-context` covers selecting source lines and sharing their Git context as Markdown.

### Modified Capabilities

None.

## Impact

The file reader, shared diff viewer, hunk list and their callers need selection and source information. Existing Git responses and the clipboard API provide the data. No new service or dependency is planned.
