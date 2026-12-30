import { invoke as tauriInvoke } from '@tauri-apps/api/core';
import type { Action } from './bindings/Action';
import type { BlameLine } from './bindings/BlameLine';
import type { Branch } from './bindings/Branch';
import type { Commit } from './bindings/Commit';
import type { CommitDetails } from './bindings/CommitDetails';
import type { ConsoleEntry } from './bindings/ConsoleEntry';
import type { FileChange } from './bindings/FileChange';
import type { FileDiff } from './bindings/FileDiff';
import type { FileText } from './bindings/FileText';
import type { HeadInfo } from './bindings/HeadInfo';
import type { Hunk } from './bindings/Hunk';
import type { LineChange } from './bindings/LineChange';
import type { LogRow } from './bindings/LogRow';
import type { RebaseStep } from './bindings/RebaseStep';
import type { RepoInfo } from './bindings/RepoInfo';
import type { RepoOp } from './bindings/RepoOp';
import type { Stash } from './bindings/Stash';
import type { Status } from './bindings/Status';
import type { TextHit } from './bindings/TextHit';
import type { TreeFile } from './bindings/TreeFile';
import type { Worktree } from './bindings/Worktree';
import type { WorktreeOf } from './bindings/WorktreeOf';

let activeTab = '';
/**
 * Calls go to the active tab's repository. Hidden tabs must not call the backend
 * (ponytail: a call chain straddling a tab switch would land on the new tab; pass `tab` explicitly if that bites).
 */
export const setActiveTab = (id: string) => {
	activeTab = id;
};

/** Every backend call goes through the single `call` command (see commands.rs). */
const invoke = <T>(cmd: string, args: Record<string, unknown> = {}) =>
	tauriInvoke<T>('call', { cmd, args: { tab: activeTab, ...args } });

/** Opens the repository, or one of its files, in another app. */
export const openIn = (app: string, path: string | null = null) => invoke<null>('open_in', { app, path });
// A terminal belongs to its tab and may be driven while that tab is hidden, so these name it.
export const termOpen = (tab: string, cols: number, rows: number) => invoke<null>('term_open', { tab, cols, rows });
export const termWrite = (tab: string, data: string) => invoke<null>('term_write', { tab, data });
export const termResize = (tab: string, cols: number, rows: number) => invoke<null>('term_resize', { tab, cols, rows });
export const termClose = (tab: string) => invoke<null>('term_close', { tab });
/** Drops the tab's repository, console and terminal. */
export const closeTab = (tab: string) => invoke<null>('close_tab', { tab });
export const openRepo = (path: string) => invoke<RepoInfo>('open_repo', { path });
/** Null unless the folder is a linked worktree. */
export const worktreeOf = (path: string) => invoke<WorktreeOf | null>('worktree_of', { path });
export const recentRepos = () => invoke<string[]>('recent_repos');
export const forgetRecent = (path: string) => invoke<string[]>('forget_recent', { path });
export const initRepo = (path: string) => invoke<null>('init_repo', { path });
/** Resolves to the folder the repository was cloned into. */
export const cloneRepo = (url: string, parent: string) => invoke<string>('clone_repo', { url, parent });
export const getRepoInfo = () => invoke<RepoInfo>('get_repo_info');
/** `branch`: only that branch's history; null for every branch. */
export const getLog = (branch: string | null, skip: number, limit: number) =>
	invoke<LogRow[]>('get_log', { branch, skip, limit });
/** Everyone with a commit in the log, sorted by name. */
export const getAuthors = () => invoke<string[]>('get_authors');
/** Commits that touched a file or folder, newest first. */
export const getPathLog = (path: string, limit: number) => invoke<Commit[]>('get_path_log', { path, limit });
export const getRefs = () => invoke<Branch[]>('get_refs');
export const getWorktrees = () => invoke<Worktree[]>('get_worktrees');
export const getHead = () => invoke<HeadInfo>('get_head');
export const getCommitDetails = (hash: string) => invoke<CommitDetails>('get_commit_details', { hash });
export const getFileDiff = (hash: string, change: FileChange) => invoke<FileDiff>('get_file_diff', { hash, change });
export const getLineChanges = () => invoke<LineChange[]>('get_line_changes');
export const getTreeFiles = () => invoke<TreeFile[]>('get_tree_files');
export const searchText = (query: string) => invoke<TextHit[]>('search_text', { query });
export const searchCommits = (query: string) => invoke<Commit[]>('search_commits', { query });
export const getFileText = (path: string) => invoke<FileText>('get_file_text', { path });
export const getFileBlame = (path: string) => invoke<BlameLine[]>('get_file_blame', { path });
export const getConsole = () => invoke<ConsoleEntry[]>('get_console');
export const clearConsole = () => invoke<null>('clear_console');
export const cliMissing = () => invoke<boolean>('cli_missing');
export const installCli = () => invoke<null>('install_cli');
export const startupPath = () => invoke<string | null>('startup_path');

// Changes

export const getStatus = () => invoke<Status>('get_status');
export const getOp = () => invoke<RepoOp | null>('get_op');
export const getWorkingDiff = (path: string, oldPath: string | null, staged: boolean) =>
	invoke<FileDiff>('get_working_diff', { path, oldPath, staged });
export const getHunks = (path: string, staged: boolean) => invoke<Hunk[]>('get_hunks', { path, staged });
export const stage = (paths: string[]) => invoke<null>('stage', { paths });
export const unstage = (paths: string[]) => invoke<null>('unstage', { paths });
export const stageHunk = (path: string, index: number, staged: boolean) =>
	invoke<null>('stage_hunk', { path, index, staged });
export const discard = (files: FileChange[]) => invoke<null>('discard', { files });
export const commit = (message: string, amend: boolean) => invoke<null>('commit', { message, amend });
export const getChangelists = () => invoke<unknown>('get_changelists');
export const setChangelists = (data: unknown) => invoke<null>('set_changelists', { data });

// Actions
export const runAction = (action: Action) => invoke<null>('run_action', { action });

// Stashes
export const getStashes = () => invoke<Stash[]>('get_stashes');
export const getStashFiles = (hash: string) => invoke<FileChange[]>('get_stash_files', { hash });
export const getStashDiff = (hash: string, change: FileChange) => invoke<FileDiff>('get_stash_diff', { hash, change });

// Interactive rebase
export const rebasePlan = (from: string) => invoke<Commit[]>('rebase_plan', { from });
export const rebaseStart = (from: string, steps: RebaseStep[]) => invoke<null>('rebase_start', { from, steps });
export const rewordHead = (message: string) => invoke<null>('reword_head', { message });
