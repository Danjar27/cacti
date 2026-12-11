# Cacti: a desktop Git client — design

Name: **Cacti**. Date: 2026-12-11.

## Intent

A standalone desktop Git client for Dani's own daily use. JetBrains has no Git-only product, but its Git tool window (log graph, colored lanes, branch tree, commit details, commit/stash panels) is the workflow Dani wants. Cacti keeps that look and the graph, drops everything editor-related, and reorganizes the rest into three tabs so each job has the full window.

Success: Dani does all daily Git work in Cacti instead of IntelliJ or the terminal: browsing history, committing, stashing, pulling and pushing, cherry-picking and interactive rebase.

## Goals

- The JetBrains log visual: dense dark UI, commit graph with colored lanes and merge curves, branch/tag tree, ref pills, commit details pane.
- All everyday Git operations from the UI: commit (with amend), stage/unstage (files and hunks), pull, push, fetch, branch create/checkout/rename/delete, merge, rebase, interactive rebase, cherry-pick, revert, reset, stash (push/apply/pop/drop/branch).
- Behaves exactly like the user's command-line git: same config, hooks, credentials, SSH keys, signing.

## Non-goals

- Editing files. Cacti shows diffs but never edits source files.
- Multi-user/team features, hosting integration (PRs, issues) in v1.
- Windows support in v1 (macOS first; Tauri keeps Linux/Windows possible later).

## Anti-goals (failure even if it "works")

- Turning into an IDE: no file tree browser, no editor tabs, no project view.
- Behaving differently from terminal git (e.g. a hook not running, a credential helper ignored).
- Losing work: any destructive operation (reset --hard, drop stash, discard changes, force push) without a confirmation.

## Constraints

- Tauri 2, Rust backend, React + TypeScript frontend. (Dani's choice.)
- The real `git` binary is required and is the only thing that touches the repository.
- Rust is not installed on Dani's machine yet; setup must install it (rustup). Bun and Node are available.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Rust runs the `git` CLI with machine-readable output, parses it, sends typed data to the UI | Exact git behaviour for free (hooks, config, credentials, worktrees); needs chunked loading for very large repos | **Chosen** |
| B | libgit2 (git2-rs) for reads, CLI for writes | Faster reads on huge repos; two code paths that can disagree; libgit2 lags git on worktrees/hooks/config; rebase -i needs the CLI anyway | Rejected |
| C | Frontend runs git via Tauri's shell plugin, no custom Rust | Least Rust; shell permissions must allow arbitrary args; large outputs cross the IPC at once; streaming/cancel is awkward | Rejected |

A pure-Rust UI (gpui, iced, egui, Slint) was also rejected: the needed widgets (trees, dense filterable tables, context menus, diff view, native-feeling text input) are immature there and would dominate the work.

## Architecture (decided)

- **Rust owns all Git logic**: spawning `git`, parsing output into typed structs, computing graph lanes, watching the working tree for changes, driving interactive rebase, streaming progress for long operations, cancellation.
- **TypeScript only renders** the typed data and sends user intents back as Tauri commands. Types are defined once in Rust and generated for TypeScript (builder picks the tool, e.g. `specta`/`ts-rs`).
- **Console**: every git command Cacti runs is recorded (command, exit code, output) and viewable, like IntelliJ's Console tab.
- **Interactive rebase**: run `git rebase -i` with `GIT_SEQUENCE_EDITOR` (and `GIT_EDITOR` for reword) pointing at Cacti, so git hands the todo list to the app and the app writes it back. Same technique as IntelliJ.
- **Large histories**: the log is loaded in pages and the commit list is virtualized; lane layout must work incrementally over pages.

## Repositories (decided)

One repository at a time, in a single window. Opening another repository replaces the current one. A recent-repositories list makes switching quick. No repo tabs, no multi-window state.

## UI (decided, from mockups)

A top bar on every tab: repo name, current-branch pill, tabs **Branches · Stashes (n) · Changes (n)**, and **Fetch / Pull ↓n / Push ↑n** buttons with ahead/behind counts.

### Branches tab

Three columns:

1. **Branch tree**: search box; Local (with ↑↓ ahead/behind per branch, "merged" hint, folders for `a/b` names), Remote (per remote), Tags. Current branch starred.
   **Worktrees** section in the same tree: lists linked worktrees (path, checked-out branch). Actions: open (switches Cacti to that worktree), create from a branch, remove (confirm), prune.
   Right-click a branch: checkout, new branch from, merge into current, rebase current onto, push, rename, delete.
2. **Log with graph**: JetBrains-style lanes and colored curves, ref pills on commits, columns for subject, hash, author, date. Filter bar: text-or-hash search, user, date, paths, branch.
   Right-click a commit: cherry-pick, revert, reset current branch to here (soft/mixed/hard), new branch here, new tag here, interactive rebase from here, copy hash.
3. **Commit details**: changed files as a tree (with counts), full message, hash/author/date, branches containing it. Selecting a file shows its diff (presentation left to builder: overlay/split/window).

**Interactive rebase mode**: "Interactive rebase from here…" switches the log into an edit mode where the commits being rebased become a draggable list with pick / reword / edit / squash / fixup / drop per commit, a live preview of the resulting graph, and Start / Abort. Conflicts during rebase/merge/cherry-pick are reported with the conflicted files listed and Continue / Skip / Abort actions.

### Stashes tab

Three columns: stash list (message, `stash@{n}`, source branch, age, file count) → files of the selected stash → diff of the selected file. Actions: Pop, Apply, Branch from stash…, Drop (confirm). Right-click a file: apply this file only.

### Changes tab

Three columns:

1. **Changelists**, each split into Staged and Unstaged, plus Unversioned. Checkboxes stage/unstage files. Toolbar: refresh, rollback (confirm), stash….
2. **Diff** of the selected file, side-by-side or unified, with per-hunk stage/unstage.
3. **Commit box**: Amend last commit checkbox, message, Commit and Commit and Push; below it the **unpushed commits** with Undo (soft reset of last commit), Reword, Amend.

Changelists are app-side groupings (Git has none), persisted per repository in app data, like IntelliJ's. Staging is real git index state. *(Claude's call)* Commit commits exactly what is staged; changelists only group and filter, they never decide what gets committed.

## Credentials *(Claude's call)*

Git runs without a terminal, so any password/passphrase/2FA prompt goes through `GIT_ASKPASS` / `SSH_ASKPASS` pointing at Cacti, which shows a native prompt. Existing credential helpers and ssh-agent keep working untouched; the prompt is only the fallback.

## Left to the builder

- Frontend libraries beyond React (proposed: TanStack Virtual for the log, CodeMirror 6 merge view for diffs).
- Rust↔TS type generation tool, crate choices (file watcher, process handling).
- Exact git output formats and parsing; graph lane algorithm.
- Where diffs from Branches/Stashes appear.
- Keyboard shortcuts, theming details (match JetBrains "New UI" dark).
- Test strategy: parsing and lane layout must have tests against real fixture repos.
