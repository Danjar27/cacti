# Design

## Context

The Files tab reads the working-tree text through `get_file_text` and renders it in `Reader` (CodeMirror, `src/ui/DiffView.tsx`). Settings preferences use small localStorage modules (`src/settings/startup.ts`).

## Goals / Non-Goals

**Goals:** blame column in the reader, on by default, toggle in Settings, no delay to showing the file.

**Non-Goals:** diffs, other revisions, commit navigation, whitespace/move detection options.

## Decisions

- **Backend:** new `get_file_blame` call running `git blame --porcelain -- <path>` (working tree, so uncommitted lines come back as the all-zero commit). Parse into `Vec<BlameLine { commit, author, time, summary }>` indexed by line, via the runner so it appears in the console. Alternative: `--incremental`; rejected as harder to parse for no gain on typical files.
- **Loading:** `FilesTab` requests blame after the text, separately, so the file shows immediately and the column fills in. Failure yields no column.
- **Rendering:** a CodeMirror `gutter` in `Reader`, fed by a `blame` prop; the marker appears on the first line of each commit run and blank (same block tone) on the rest. Block tone alternates between two tokens in `src/theme.css` so adjacent commits differ; uncommitted uses the accent token. Width fixed from the longest rendered label. Tooltip via `title`.
- **Setting:** `src/settings/blame.ts` (default on, key `cacti:blame`), a Checkbox in the General section of `SettingsDialog`. The tab reads it on `storage`/settings change so it applies live; when off, no request is made.

## Risks / Trade-offs

- Blame on huge files can be slow; it loads async, so reading is unaffected. A size cap can be added if needed.
- Stale blame if the file changes on disk: reloaded with the existing `cacti:changed`/focus refresh.
