# Cacti Plan 1: Foundation + read-only Branches tab — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Tauri app that opens one repository and shows the Branches tab: branch/remote/tag/worktree tree, the JetBrains-style commit graph with lanes, commit details with changed files and a diff, plus a console of every git command run.

**Architecture:** Rust spawns the real `git` binary, parses its output into typed structs, computes graph lanes, and exposes thin Tauri commands. React/TypeScript only renders. Types are exported from Rust to TS with `ts-rs`.

**Tech Stack:** Tauri 2, Rust (stable), React 19 + TypeScript + Vite, Bun, `ts-rs`, `@tanstack/react-virtual`, `@codemirror/merge`, `tauri-plugin-dialog`, Vitest, `tempfile` (Rust dev).

**Spec:** `docs/superpowers/specs/2026-12-11-cacti-git-client-design.md`

## Global Constraints

- Tauri 2, Rust backend, React + TypeScript frontend.
- The real `git` binary is the only thing that touches the repository. No libgit2.
- Rust owns all Git logic; TypeScript only renders and sends intents.
- One repository at a time, in a single window. Opening another replaces the current one; recent-repositories list.
- Never edits files. Diffs are read-only.
- macOS first.
- Every git invocation is recorded in the console (command, exit code, output).
- Every git invocation sets `GIT_TERMINAL_PROMPT=0` and `LC_ALL=C` (askpass comes in Plan 3).
- Package manager: Bun. Commit messages: one concise line, no co-author or AI trailers.
- Theme tokens (JetBrains New UI dark): bg `#1e1f22`, panel `#2b2d30`, border `#393b40`, text `#bcbec4`, strong text `#dfe1e5`, muted `#6f737a`, selection `#2e436e`, accent `#3574f0`, added `#73b36e`, modified `#6c9bd2`, deleted `#8a8d93`. Lane palette, in order: `#7a6cf2 #e0a94a #4fb3a9 #d0699b #6c9bd2 #9bbf5a #d08770 #b48ead`.

## Review Focus

1. **Commit subjects containing tabs, `|`, emoji, or non-UTF-8 author names**: they display intact, never shift columns. → test in Task 3.
2. **A repository with no commits yet**: opens fine, empty log, no error toast. → test in Task 7.
3. **A folder that is not a repo, or a subfolder of one**: not a repo gives a clear error; a subfolder opens the repo root. → test in Task 7.
4. **Detached HEAD**: the top bar shows the short hash instead of a branch, and HEAD is still marked in the log. → tests in Tasks 3 and 5.
5. **Filenames with spaces, unicode, or renames in a commit**: listed correctly, with renames shown as old → new. → test in Task 6.

---

## File structure

```
src-tauri/
  Cargo.toml
  src/
    main.rs              # tauri entry
    lib.rs               # builder, plugin + command registration
    commands.rs          # thin #[tauri::command] wrappers over git::*
    state.rs             # AppState: current repo, lane state, recent repos
    git/
      mod.rs
      runner.rs          # run_git + ConsoleLog
      log.rs             # load_log, parse_log, Commit, RefLabel
      graph.rs           # LaneState, layout, GraphRow, Edge
      refs.rs            # list_branches, list_worktrees
      show.rs            # commit_details, file_diff
      test_support.rs    # TempRepo fixture (cfg(test))
src/
  main.tsx
  App.tsx                # top bar + tab switch + console drawer
  theme.css              # tokens above
  api.ts                 # typed invoke() wrappers
  bindings/              # ts-rs generated types (committed)
  repo/OpenRepo.tsx      # folder picker + recent list
  branches/
    BranchesTab.tsx      # three-column layout
    BranchTree.tsx
    buildTree.ts         # slash-names -> folders (+ test)
    LogTable.tsx         # virtualized rows
    GraphCell.tsx        # SVG per row
    graphPaths.ts        # row -> SVG path strings (+ test)
    CommitDetails.tsx
    DiffOverlay.tsx      # CodeMirror merge view
  console/ConsoleDrawer.tsx
```

---

### Task 1: Toolchain and scaffold

**Files:**
- Create: whole Tauri + React-TS skeleton at repo root, `src-tauri/`, `src/theme.css`

**Interfaces:**
- Produces: `bun run tauri dev` launches a window titled "Cacti"; `cargo test` runs in `src-tauri/`; `bun run test` runs Vitest.

- [ ] **Step 1: Install Rust** — `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y`, then `source "$HOME/.cargo/env"`. Verify: `cargo --version` prints a version.
- [ ] **Step 2: Scaffold** — `bun create tauri-app@latest cacti-tmp --template react-ts --manager bun --identifier dev.cacti.app -y`, move its contents into the repo root (keep existing `docs/`, `.gitignore`; merge ignore entries), delete `cacti-tmp`. Set `productName` "Cacti" and window title "Cacti", 1400×900, in `src-tauri/tauri.conf.json`.
- [ ] **Step 3: Add deps** — Rust: `ts-rs` (feature `serde-compat`), `serde`/`serde_json`, `thiserror`, `tauri-plugin-dialog`; dev: `tempfile`. JS: `@tanstack/react-virtual`, `@codemirror/merge`, `@codemirror/view`, `@codemirror/state`, `@tauri-apps/plugin-dialog`, dev `vitest`. Add `"test": "vitest run"` script.
- [ ] **Step 4: Replace template UI** with an empty `App.tsx` rendering "Cacti" on `theme.css` background; delete template assets and the `greet` command.
- [ ] **Step 5: Verify** — `cd src-tauri && cargo test` passes (0 tests), `bun run build` succeeds, `bun run tauri dev` opens a dark window titled Cacti.
- [ ] **Step 6: Commit** — `git add -A && git commit -m "Scaffold Tauri app"`

### Task 2: Git runner and console log

**Files:**
- Create: `src-tauri/src/git/{mod.rs,runner.rs,test_support.rs}`

**Interfaces:**
- Produces:
  - `pub struct GitOutput { pub stdout: String, pub stderr: String, pub code: i32 }`
  - `#[derive(TS, Serialize, Clone)] pub struct ConsoleEntry { pub args: Vec<String>, pub code: i32, pub stderr: String, pub started_at_ms: i64, pub duration_ms: u32 }` (export to `src/bindings/`)
  - `pub struct ConsoleLog(Mutex<Vec<ConsoleEntry>>)` with `fn entries(&self) -> Vec<ConsoleEntry>`; ring buffer capped at 500.
  - `pub fn run_git(repo: &Path, args: &[&str], console: &ConsoleLog) -> Result<GitOutput, GitError>`; non-zero exit → `GitError::Failed { code, stderr }`; spawn failure → `GitError::Spawn(String)`. Stdout decoded with `String::from_utf8_lossy`.
  - `#[cfg(test)] pub struct TempRepo { pub dir: TempDir }` with `new() -> Self` (init, `user.name`/`user.email` set locally, default branch `main`), `commit(&self, file: &str, content: &str, msg: &str) -> String` (returns hash), `git(&self, args: &[&str]) -> String`.

- [ ] **Step 1: Failing tests** in `runner.rs`:
  - `runs_git_and_records_console`: `run_git(repo, &["rev-parse","--is-inside-work-tree"])` → stdout `"true\n"`, and `console.entries()` has 1 entry with `args == ["rev-parse","--is-inside-work-tree"]`, `code == 0`.
  - `failure_is_error_and_still_recorded`: `run_git(tmp_non_repo, &["status"])` → `Err(GitError::Failed{code:128,..})`, console has 1 entry with `code == 128`.
  - `console_caps_at_500`: 501 pushes → `entries().len() == 500`, oldest dropped.
- [ ] **Step 2: Run** `cargo test git::runner` → FAIL (not defined).
- [ ] **Step 3: Implement** with `std::process::Command::new("git").current_dir(repo).env("GIT_TERMINAL_PROMPT","0").env("LC_ALL","C")`.
- [ ] **Step 4: Run** `cargo test git::runner` → PASS.
- [ ] **Step 5: Commit** — `git commit -am "Add git runner with console log"` (add new files first).

### Task 3: Log loading and parsing

**Files:**
- Create: `src-tauri/src/git/log.rs`

**Interfaces:**
- Consumes: `run_git`, `ConsoleLog`, `TempRepo`.
- Produces (all `TS + Serialize`):
  - `pub enum RefKind { Head, LocalBranch, RemoteBranch, Tag }`
  - `pub struct RefLabel { pub name: String, pub kind: RefKind }` (name is short: `main`, `origin/main`, `v1`; `HEAD` for detached head)
  - `pub struct Commit { pub hash: String, pub parents: Vec<String>, pub author_name: String, pub author_email: String, pub timestamp: i64, pub refs: Vec<RefLabel>, pub subject: String, pub is_head: bool }`
  - `pub fn parse_log(raw: &str) -> Vec<Commit>`
  - `pub fn load_log(repo: &Path, skip: usize, limit: usize, console: &ConsoleLog) -> Result<Vec<Commit>, GitError>` running `git log --all --topo-order --decorate=full --format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%D%x1f%s%x1e --skip=N --max-count=M`. Empty repo (`git log` exit 128 with "does not have any commits") returns `Ok(vec![])`.

`%D` with `--decorate=full` looks like `HEAD -> refs/heads/main, refs/remotes/origin/main, tag: refs/tags/v1` or `HEAD, refs/heads/x` when detached. `HEAD -> X` sets `is_head` and yields X's label; bare `HEAD` sets `is_head` and yields `RefLabel{name:"HEAD",kind:Head}`; skip `refs/remotes/*/HEAD`.

- [ ] **Step 1: Failing tests:**
  - `parses_refs_and_parents`: hand-written raw string with two records → first has `parents.len()==2`, refs `[main LocalBranch, origin/main RemoteBranch, v1 Tag]`, `is_head==true`.
  - `subject_with_tab_pipe_emoji_survives`: subject `"fix:\tpipe | 🌵"` round-trips exactly.
  - `detached_head_label`: `%D` = `"HEAD, refs/heads/x"` → `is_head`, refs contain `HEAD` (Head) and `x`.
  - `load_log_pages`: TempRepo with 5 commits → `load_log(skip 0, limit 3)` returns 3 newest, `load_log(3,3)` returns 2.
  - `load_log_empty_repo`: fresh TempRepo with no commits → `Ok(vec![])`.
- [ ] **Step 2: Run** `cargo test git::log` → FAIL.
- [ ] **Step 3: Implement** splitting on `\x1e` then `\x1f` (trim leading `\n` per record).
- [ ] **Step 4: Run** `cargo test git::log` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Parse git log with refs"`.

### Task 4: Graph lane layout

**Files:**
- Create: `src-tauri/src/git/graph.rs`

**Interfaces:**
- Consumes: `Commit`.
- Produces (`TS + Serialize`):
  - `pub struct Edge { pub from_lane: u16, pub to_lane: u16, pub color: u16 }`: a line from this row's center band to the next row.
  - `pub struct GraphRow { pub lane: u16, pub color: u16, pub is_merge: bool, pub merges_in: Vec<Edge>, pub edges: Vec<Edge> }`
    - `merges_in`: lines entering this row's node from the top half, from other lanes that were also waiting for this commit (`from_lane=j, to_lane=lane`).
    - `edges`: lines leaving this row toward the next row (bottom half), `j→j` for pass-through lanes and `lane→slot` for this commit's parents.
  - `#[derive(Default)] pub struct LaneState { lanes: Vec<Option<(String /*expected hash*/, u16 /*color*/)>>, next_color: u16 }`
  - `pub fn layout(state: &mut LaneState, commits: &[Commit]) -> Vec<GraphRow>`: pure and incremental. Calling it page by page with the same state must equal calling it once on the concatenation.

Algorithm, per commit in topo order:
```
waiting = indices j where lanes[j].hash == commit.hash
lane    = waiting.first() else first None slot else push new slot
color   = lanes[lane].color if it was waiting, else next_color++ % 8
merges_in = [Edge(j -> lane, lanes[j].color) for j in waiting if j != lane]; set those slots None
lanes[lane] = (parents[0], color)  or None if no parents
for p in parents[1..]:
    if some slot k already expects p: target k
    else: put (p, next_color++ % 8) in first None slot (or push); target that slot
edges = [Edge(lane -> target_k)] for each extra parent
      + [Edge(j -> j, lanes[j].color)] for every Some slot j NOT newly created by this commit's extra parents
        (this includes lane itself when it has a first parent)
sort edges by (to_lane, from_lane); trim trailing None slots
```

- [ ] **Step 1: Failing tests** (build `Commit`s with a tiny helper `c(hash, parents)`):
  - `linear_history_one_lane`: A←B←C → every row `lane==0`, edges `[0→0]` except last row `[]`.
  - `branch_and_merge`: M(parents P1,P2), P1(parent B), P2(parent B), B → M lane 0 `is_merge`, edges `[0→0, 0→1]`; P1 lane 0; P2 lane 1 with color ≠ lane 0's; B lane 0 with `merges_in == [1→0]`.
  - `octopus_three_parents`: M(P1,P2,P3) → 3 outgoing edges to lanes 0,1,2.
  - `paging_equals_single_pass`: layout of 6 commits in one call == layout of `[..3]` then `[3..]` on the same state.
  - `colors_cycle_through_8`: 9 concurrent branch tips → colors stay `< 8`.
- [ ] **Step 2: Run** `cargo test git::graph` → FAIL.
- [ ] **Step 3: Implement** the algorithm above.
- [ ] **Step 4: Run** `cargo test git::graph` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Add incremental graph lane layout"`.

### Task 5: Branches, tags and worktrees

**Files:**
- Create: `src-tauri/src/git/refs.rs`

**Interfaces:**
- Produces (`TS + Serialize`):
  - `pub struct Branch { pub name: String, pub kind: RefKind, pub target: String, pub upstream: Option<String>, pub ahead: u32, pub behind: u32, pub is_current: bool }`
  - `pub struct Worktree { pub path: String, pub branch: Option<String>, pub head: String, pub is_main: bool }`
  - `pub struct HeadInfo { pub branch: Option<String>, pub short_hash: Option<String> }`
  - `pub fn list_refs(repo, console) -> Result<Vec<Branch>, GitError>` via `git for-each-ref --format=%(refname)%1f%(objectname)%1f%(upstream:short)%1f%(upstream:track,nobracket)%1f%(HEAD) refs/heads refs/remotes refs/tags`, skipping `refs/remotes/*/HEAD`. Track text like `ahead 1, behind 2` / `gone` / empty.
  - `pub fn list_worktrees(repo, console) -> Result<Vec<Worktree>, GitError>` via `git worktree list --porcelain` (first record is main).
  - `pub fn head_info(repo, console) -> Result<HeadInfo, GitError>` via `git symbolic-ref -q --short HEAD`, falling back to `git rev-parse --short HEAD`, both None in an empty repo.

- [ ] **Step 1: Failing tests:**
  - `lists_local_remote_tags`: TempRepo with `main`, branch `feat/x`, tag `v1`, plus a bare clone added as remote `origin` and fetched → kinds correct, `main.is_current`, `origin/main` RemoteBranch, no `origin/HEAD`.
  - `ahead_behind`: main tracks origin/main, one extra local commit → `ahead==1, behind==0`.
  - `worktrees`: `git worktree add ../wt -b wt-branch` → 2 entries, second `branch==Some("wt-branch")`, first `is_main`.
  - `detached_head_info`: checkout a hash → `branch None`, `short_hash Some(7+ chars)`.
- [ ] **Step 2: Run** `cargo test git::refs` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `git commit -m "List branches, tags and worktrees"`.

### Task 6: Commit details and file diff

**Files:**
- Create: `src-tauri/src/git/show.rs`

**Interfaces:**
- Produces (`TS + Serialize`):
  - `pub enum FileStatus { Added, Modified, Deleted, Renamed, Copied, TypeChanged }`
  - `pub struct FileChange { pub path: String, pub old_path: Option<String>, pub status: FileStatus }`
  - `pub struct CommitDetails { pub hash: String, pub message: String, pub author_name: String, pub author_email: String, pub committer_name: String, pub timestamp: i64, pub files: Vec<FileChange>, pub contained_in: Vec<String> }`
  - `pub struct FileDiff { pub path: String, pub old_text: String, pub new_text: String, pub binary: bool }`
  - `pub fn commit_details(repo, hash, console) -> Result<CommitDetails, GitError>`: message/author via `git show -s --format=%B%x1f%an%x1f%ae%x1f%cn%x1f%at`; files via `git diff-tree -r -z -M --root --no-commit-id --name-status --first-parent <hash>` (`-z` NUL-separated; R/C records carry two paths); `contained_in` via `git branch -a --contains <hash> --format=%(refname:short)`.
  - `pub fn file_diff(repo, hash, change: &FileChange, console) -> Result<FileDiff, GitError>`: old = `git show <hash>^:<old_path or path>` (empty for Added or root commit), new = `git show <hash>:<path>` (empty for Deleted). `binary` when either side contains a NUL byte in the first 8000 bytes; then both texts are empty.

- [ ] **Step 1: Failing tests:**
  - `details_message_and_files`: commit touching `a.txt` (M), `dir/new file ü.txt` (A), deleting `gone.txt` (D) → three FileChanges with exact paths and statuses; `message` equals the full multi-line message.
  - `rename_detected`: `git mv old.txt new.txt` with same content → `Renamed`, `old_path==Some("old.txt")`.
  - `root_commit_files`: first commit's files all `Added`.
  - `file_diff_texts`: modified file → `old_text`/`new_text` match the two versions; added file → `old_text==""`.
  - `binary_file_flagged`: commit a file with bytes `[0,159,146,150]` → `binary==true`.
- [ ] **Step 2: Run** `cargo test git::show` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `git commit -m "Add commit details and file diff"`.

### Task 7: App state and Tauri commands

**Files:**
- Create: `src-tauri/src/{state.rs,commands.rs}`; Modify: `src-tauri/src/lib.rs`; Create: `src/api.ts`, `src/bindings/*` (generated)

**Interfaces:**
- Consumes: everything from Tasks 2–6.
- Produces:
  - `pub struct AppState { pub repo: Mutex<Option<PathBuf>>, pub lanes: Mutex<LaneState>, pub console: ConsoleLog }`
  - `#[derive(TS, Serialize)] pub struct RepoInfo { pub root: String, pub name: String, pub head: HeadInfo }`
  - `#[derive(TS, Serialize)] pub struct LogRow { pub commit: Commit, pub graph: GraphRow }`
  - `pub fn open_repo_at(path: &Path, state: &AppState) -> Result<RepoInfo, String>`: `git rev-parse --show-toplevel`. Not a repo → `Err("Not a Git repository: <path>")`. Resets lane state. Adds to recent list.
  - Recent list: `recent.json` in `app_data_dir`, newest first, max 10, deduped: `fn load_recent(dir) -> Vec<String>`, `fn push_recent(dir, root) -> Vec<String>`.
  - Commands (errors as `String`): `open_repo(path) -> RepoInfo`, `recent_repos() -> Vec<String>`, `get_log(skip: usize, limit: usize) -> Vec<LogRow>` (skip 0 resets lane state), `get_refs() -> Vec<Branch>`, `get_worktrees() -> Vec<Worktree>`, `get_head() -> HeadInfo`, `get_commit_details(hash) -> CommitDetails`, `get_file_diff(hash, change: FileChange) -> FileDiff`, `get_console() -> Vec<ConsoleEntry>`.
  - `src/api.ts`: one typed async function per command, same names in camelCase (`openRepo`, `getLog`, …), using generated types.

- [ ] **Step 1: Failing tests** (in `state.rs`/`commands.rs`, calling the plain fns, not the Tauri wrappers):
  - `open_subfolder_resolves_root`: `open_repo_at(repo/sub)` → `root == repo` (canonicalized).
  - `open_non_repo_errors`: temp dir without git → `Err` starting with `"Not a Git repository"`.
  - `open_empty_repo_ok`: fresh init → `Ok`, `head.branch == Some("main")`; `get_log(0,100)` → empty.
  - `recent_dedup_and_cap`: pushing 12 paths with one duplicate → 10 entries, duplicate moved to front.
- [ ] **Step 2: Run** `cargo test state commands` → FAIL.
- [ ] **Step 3: Implement**, register commands and `tauri_plugin_dialog::init()` in `lib.rs`, add `dialog:allow-open` to the default capability. Generate bindings with `cargo test export_bindings` (ts-rs `#[ts(export, export_to = "../../src/bindings/")]`).
- [ ] **Step 4: Run** `cargo test` → all PASS; `bun run build` → type-checks against bindings.
- [ ] **Step 5: Commit** — `git commit -m "Expose repo, log, refs and details commands"`.

### Task 8: App shell, open repo, console drawer

**Files:**
- Create/modify: `src/App.tsx`, `src/theme.css`, `src/repo/OpenRepo.tsx`, `src/console/ConsoleDrawer.tsx`

**Interfaces:**
- Consumes: `openRepo`, `recentRepos`, `getHead`, `getConsole` from `api.ts`.
- Produces: `<App>` with state `repo: RepoInfo | null`. Top bar: repo name, branch pill (branch or short hash), tabs **Branches · Stashes · Changes** (Stashes and Changes rendered disabled with tooltip "Coming in a later plan"), and Fetch/Pull/Push buttons rendered disabled (wired up in Plan 3). A status bar at the bottom with a "Console" toggle opens `ConsoleDrawer` (list of `ConsoleEntry`: `git <args>`, exit code colored red when ≠ 0, duration, stderr expandable; refreshed when opened).

- [ ] **Step 1: Implement** the welcome screen (no repo): "Open repository…" button using `open({ directory: true })` from `@tauri-apps/plugin-dialog`, plus a recent list (click to open). Errors from `openRepo` shown inline under the button.
- [ ] **Step 2: Implement** the top bar, tabs, status bar and console drawer with theme tokens. Menu item/shortcut ⌘O reopens the picker.
- [ ] **Step 3: Verify manually** — `bun run tauri dev`: open this Cacti repo → top bar shows `cacti`-folder name and `docs/design` or current branch; picking a non-repo folder shows "Not a Git repository: …"; the console lists the `rev-parse` call with exit 0.
- [ ] **Step 4: Commit** — `git commit -m "Add app shell, open repo and console"`.

### Task 9: Branches tab

**Files:**
- Create: `src/branches/*` (see file structure), `src/branches/buildTree.test.ts`, `src/branches/graphPaths.test.ts`

**Interfaces:**
- Consumes: `getLog`, `getRefs`, `getWorktrees`, `getCommitDetails`, `getFileDiff`; types `LogRow`, `GraphRow`, `Edge`, `Branch`, `Worktree`, `CommitDetails`, `FileChange`.
- Produces:
  - `buildTree(names: string[]): TreeNode[]` where `type TreeNode = { label: string; fullName?: string; children: TreeNode[] }`; folders sorted before leaves, alphabetical, `a/b/c` nests two folders.
  - `rowPaths(row: GraphRow, laneWidth: number, rowHeight: number): { d: string; color: number }[]`: SVG path data per edge. Edges `j→j` are vertical lines from the row's center to the bottom. `a→b` with a≠b is a cubic curve from the center of lane a to lane b at the bottom. `merges_in` edges curve from the top of lane j to the center of `row.lane`. Also a line from the top to the center of `row.lane` whenever the previous row had an edge ending in `row.lane` (the caller passes `prevRow` as an optional 4th arg).
  - Layout constants: row height 22px, lane width 14px, node radius 3.5px (merge commits: hollow ring r 4.5px).

- [ ] **Step 1: Failing tests** (Vitest):
  - `buildTree(["main","feat/a","feat/b","backup/x/y"])` → top level `[backup/, feat/, main]`; `feat` has `a,b`; `backup/x/y` → backup→x→y.
  - `rowPaths({lane:0,color:0,edges:[{from_lane:0,to_lane:0,color:0}],merges_in:[],is_merge:false},14,22)` → one path `"M7 11 V22"`.
  - A `0→1` edge yields a path starting `M7 11` and ending at `21 22`.
- [ ] **Step 2: Run** `bun run test` → FAIL.
- [ ] **Step 3: Implement** `buildTree.ts` and `graphPaths.ts`.
- [ ] **Step 4: Run** `bun run test` → PASS.
- [ ] **Step 5: Implement components:**
  - `BranchesTab`: three resizable columns (22% / flex / 27%).
  - `BranchTree`: search box filtering by substring. Sections Local (★ current, `↑n ↓n` in added/deleted colors, "gone" when the upstream is gone), Remote (grouped per remote), Tags, Worktrees (path basename + branch). Clicking a branch selects and scrolls to its target commit in the log (load more pages until found, max 20 pages).
  - `LogTable`: TanStack Virtual, loading 500 rows per page as you near the end. Columns: graph | subject + ref pills (local accent-purple, remote, tag teal, HEAD bold) | hash (8 chars) | author | date (locale short). Keyboard ↑/↓ moves the selection.
  - `CommitDetails`: file tree (via `buildTree` on paths, status colors, count header), message in monospace, hash · author · date, "In: branches". Clicking a file opens `DiffOverlay`.
  - `DiffOverlay`: modal at 90% of the window with `@codemirror/merge` `MergeView`, both sides read-only, side-by-side. Binary shows "Binary file". Esc closes.
- [ ] **Step 6: Verify manually** on a real repo with merges (e.g. clone `https://github.com/tauri-apps/tauri` shallow `--depth 3000`): lanes and curves render without gaps, scrolling stays smooth past 2,000 rows, clicking a commit shows its files, a file opens the diff, a branch click jumps to its commit.
- [ ] **Step 7: Commit** — `git commit -m "Add Branches tab with graph, tree and details"`.

---

## Roadmap (later plans, each its own spec-checked plan)

2. **Changes tab**: status parsing (`status --porcelain=v2 -z`), stage/unstage files and hunks (`apply --cached`), changelists persisted per repo, commit/amend, unpushed list with undo/reword/amend, filesystem watcher for auto-refresh.
3. **Remote ops + credentials**: fetch/pull/push with streamed progress and cancel, ahead/behind in the top bar, `GIT_ASKPASS`/`SSH_ASKPASS` native prompt.
4. **Branch & commit actions**: checkout/new/rename/delete/merge/rebase-onto, cherry-pick/revert/reset/tag, conflict state with Continue/Skip/Abort, confirmations for destructive ops, worktree create/open/remove/prune.
5. **Stashes tab**: list, files, diff, pop/apply/branch/drop, apply single file.
6. **Interactive rebase mode**: `GIT_SEQUENCE_EDITOR`/`GIT_EDITOR` handoff, draggable todo list, graph preview, start/abort.
