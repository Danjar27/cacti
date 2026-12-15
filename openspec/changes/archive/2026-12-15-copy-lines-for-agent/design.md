# Design

## Context

Files reads HEAD. The shared CodeMirror viewer holds the new document and renders deletions as widgets. Changes defaults to a separate list of Git hunks. Native text selection alone cannot identify each deleted row or distinguish identical old and new line numbers.

## Goals / Non-Goals

Use one selection model and Markdown formatter across the three renderers. Leave text selection, stage operations and the clipboard's normal keyboard shortcut alone. Exclude prompt editing, multi-range collection and direct integration with agent services.

## Decisions

### Interaction and alternatives

Use the number gutter for explicit whole-line selection. Add a narrow number column to hunks. Support drag, Shift-click and a focusable gutter with arrow navigation, Space to anchor and Shift+Arrow to extend. Keep a visible focus ring. Right-click the highlighted code or its gutter to open the existing context menu. Shift+F10 opens it from the keyboard. Escape dismisses the menu first, then clears the range before a diff overlay can close.

    Copy code block
    Copy for agent

The first action joins the selected source lines without gutter numbers, patch markers or Markdown. The second includes the Git metadata and diff prefixes described below. Both write immediately. This keeps headers unchanged even in narrow panes and leaves ordinary text copy alone. Show a selection edge alongside the existing change colors.

### Map displayed rows to source text

Keep an anchor and endpoint per viewer, keyed by display order and contiguous section. Resolve endpoints through a shared row description with kind, optional old and new numbers, and source text. Clamp at folds or hunk boundaries. Resolve only the requested interval so scrolling through large files does not require duplicating the document.

- Files uses CodeMirror document line numbers. Exclude the synthetic empty row after a final newline.
- Unified diffs derive old and new offsets from merge chunks and original text. Give each deleted gutter entry its own target, including single deletions. Decorate live document lines and highlight individual deletion widget rows on redraw. Use fold boundaries from the view and never infer source text from mounted DOM nodes.
- Hunks start both counters at the header coordinates. Context advances both, removal only old, addition only new. Skip the no-newline marker. Keep original patch bytes and staging indexes intact.

### Bind source identity to the load

Pass repository name and HeadInfo from Workspace. Carry the comparison and known old path from the caller with the loaded data. In Files, invalidate pending loads on checkout or file changes. Guard all async results by request identity and disable copying during transitions. Read from the displayed snapshot on copy, since fetching again could pick up edits.

Label HEAD with its short hash, staged as HEAD versus index, unstaged as index versus working tree, and new or conflicted files explicitly. Use the selected commit and parent or stash hash and base for historical comparisons. Identify untracked stash additions separately. Label the current checkout independently and use detached HEAD with its hash when available.

### Clipboard format

Use a pure formatter. Quote metadata as Markdown inline code with safe delimiters and escape embedded line breaks. Omit absolute paths. Use a known language tag or an untagged fence for files and a diff fence for comparisons. Use at least three backticks and one more than the longest run in the payload. Preserve blank lines and indentation. Only include coordinates that exist.

Example for an illustrative file selection

~~~~markdown
- Repository: `cacti`
- File: `api.ts`
- Path: `src/api.ts`
- Checkout: `main`
- Source: `HEAD (a1b2c3d)`
- Lines: `12-14`

```ts
export function label(path: string) {
  return path.split('/').pop();
}
```
~~~~

Call navigator.clipboard.writeText directly in the menu action. Use the existing toast for completion or failure. No data leaves Cacti except through the local clipboard.

## Risks / Trade-offs

- Changes to CodeMirror widget markup could break deletion highlights. Isolate that adapter and verify individual deleted rows after folding and scrolling.
- Selection stops at gaps to avoid sharing unseen code. Users can expand a fold before selecting a longer excerpt.
- The desktop webview can deny clipboard access. Verify both the desktop and browser paths and retain the range on failure.
