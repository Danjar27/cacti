/** A stand-in for the Rust backend: sample data for every command a component reads. Writes do nothing. */
import type { InvokeArgs } from '@tauri-apps/api/core';
import type { Branch } from '../../frontend/bindings/Branch';
import type { Commit } from '../../frontend/bindings/Commit';
import type { CommitDetails } from '../../frontend/bindings/CommitDetails';
import type { ConsoleEntry } from '../../frontend/bindings/ConsoleEntry';
import type { FileChange } from '../../frontend/bindings/FileChange';
import type { LogRow } from '../../frontend/bindings/LogRow';
import type { RepoInfo } from '../../frontend/bindings/RepoInfo';
import type { Stash } from '../../frontend/bindings/Stash';
import type { Status } from '../../frontend/bindings/Status';
import type { TreeFile } from '../../frontend/bindings/TreeFile';
import type { Worktree } from '../../frontend/bindings/Worktree';

const now = Math.floor(Date.now() / 1000);
const hash = (n: number) => n.toString(16).padStart(2, '0').repeat(20);

export const repo: RepoInfo = {
	root: '/Users/sam/code/cacti',
	name: 'cacti',
	head: { branch: 'main', short_hash: hash(1).slice(0, 7) },
};

const branch = (name: string, extra: Partial<Branch> = {}): Branch => ({
	name,
	kind: 'LocalBranch',
	target: hash(1),
	upstream: null,
	ahead: 0,
	behind: 0,
	upstream_gone: false,
	is_current: false,
	...extra,
});

export const refs: Branch[] = [
	branch('main', { is_current: true, upstream: 'origin/main', ahead: 2 }),
	branch('feature/storybook', { target: hash(2), upstream: 'origin/feature/storybook', behind: 3 }),
	branch('fix/old-bug', { target: hash(4), upstream: 'origin/fix/old-bug', upstream_gone: true }),
	branch('origin/main', { kind: 'RemoteBranch' }),
	branch('origin/feature/storybook', { kind: 'RemoteBranch', target: hash(2) }),
	branch('v0.1.0', { kind: 'Tag', target: hash(5) }),
];

export const worktrees: Worktree[] = [
	{ path: repo.root, branch: 'main', head: hash(1), is_main: true },
	{ path: '/Users/sam/code/cacti-storybook', branch: 'feature/storybook', head: hash(2), is_main: false },
];

const SUBJECTS = [
	'Add file tabs',
	'Merge feature/storybook',
	'Draw story fixtures',
	'Fix the stale diff',
	'Release 0.1.0',
	'Initial commit',
];

// History: 2 merges a side branch (lane 1, commit 3) that forked from commit 4.
const PARENTS = [[2], [4, 3], [4], [5], [6], []];

export const commits: Commit[] = SUBJECTS.map((subject, i) => ({
	hash: hash(i + 1),
	parents: PARENTS[i].map(hash),
	author_name: i % 2 ? 'Alex Rivera' : 'Sam Lee',
	author_email: 'dev@example.com',
	timestamp: now - i * 90_000,
	refs: refs.filter((r) => r.target === hash(i + 1)).map((r) => ({ name: r.name, kind: r.kind })),
	subject,
	is_head: i === 0,
}));

const edge = (from_lane: number, to_lane: number) => ({ from_lane, to_lane, color: Math.max(from_lane, to_lane) });
const straight = [edge(0, 0)];
const EDGES = [straight, [edge(0, 0), edge(0, 1)], [edge(0, 0), edge(1, 1)], straight, straight, []];

export const rows: LogRow[] = commits.map((commit, i) => ({
	commit,
	graph: {
		lane: i === 2 ? 1 : 0,
		color: i === 2 ? 1 : 0,
		is_merge: i === 1,
		merges_in: i === 3 ? [edge(1, 0)] : [],
		edges: EDGES[i],
	},
}));

export const changes: FileChange[] = [
	{ path: 'frontend/ui/Checkbox.tsx', old_path: null, status: 'Modified' },
	{ path: 'frontend/ui/Logo.tsx', old_path: null, status: 'Added' },
	{ path: 'frontend/ui/Caret.tsx', old_path: 'frontend/ui/Arrow.tsx', status: 'Renamed' },
	{ path: 'docs/old.md', old_path: null, status: 'Deleted' },
];

const status: Status = {
	staged: [changes[1]],
	unstaged: [changes[0], changes[3]],
	untracked: [{ path: 'notes.txt', old_path: null, status: 'Untracked' }],
	conflicted: [{ path: 'package.json', old_path: null, status: 'Conflicted' }],
};

export const oldText = `export function greet(name: string) {\n\treturn 'Hello ' + name;\n}\n`;
export const newText = `export function greet(name = 'world') {\n\treturn \`Hello \${name}\`;\n}\n\ngreet();\n`;

export const diff = { path: 'frontend/greet.ts', old_text: oldText, new_text: newText, binary: false };

export const details: CommitDetails = {
	hash: hash(1),
	message: 'Add file tabs\n\nOpen several files at once. A single click previews, a double click pins.',
	author_name: 'Sam Lee',
	author_email: 'dev@example.com',
	committer_name: 'Sam Lee',
	timestamp: now,
	files: changes,
	contained_in: ['main', 'origin/main'],
	lines: [],
};

export const tree: TreeFile[] = [
	...['AGENTS.md', 'package.json', 'frontend/greet.ts', 'frontend/ui/Logo.tsx', 'backend/src/lib.rs'].map((path) => ({
		path,
		untracked: false,
	})),
	{ path: 'notes.txt', untracked: true },
	{ path: 'node_modules/', untracked: true },
];

export const stashes: Stash[] = [
	{ index: 0, hash: hash(9), message: 'Half-done settings page', branch: 'main', timestamp: now - 3600 },
	{ index: 1, hash: hash(10), message: 'Try another palette', branch: 'feature/storybook', timestamp: now - 200_000 },
];

const console: ConsoleEntry[] = [
	{ args: ['status', '--porcelain'], code: 0, stderr: '', started_at_ms: Date.now() - 4000, duration_ms: 12 },
	{ args: ['pull'], code: 1, stderr: 'fatal: no upstream', started_at_ms: Date.now(), duration_ms: 230 },
];

const replies: Record<string, unknown> = {
	get_repo_info: repo,
	open_repo: repo,
	startup_path: repo.root,
	get_head: repo.head,
	get_refs: refs,
	get_worktrees: worktrees,
	get_log: rows,
	get_authors: [...new Set(commits.map((c) => c.author_name))].sort(),
	get_path_log: commits,
	search_commits: commits,
	rebase_plan: commits.slice(0, 4),
	get_commit_details: details,
	get_status: status,
	get_op: null,
	get_changelists: { lists: [{ name: 'Docs', paths: ['docs/old.md'] }] },
	get_hunks: [{ header: '@@ -1,3 +1,3 @@', lines: ["-return 'Hello ' + name;", '+return `Hello ${name}`;'] }],
	get_file_diff: diff,
	get_working_diff: diff,
	get_stash_diff: diff,
	get_stashes: stashes,
	get_stash_files: changes,
	get_tree_files: tree,
	get_line_changes: [{ path: tree[0].path, added: 12, removed: 3 }],
	get_file_text: { text: newText, binary: false },
	get_file_blame: newText
		.trimEnd()
		.split('\n')
		.map((_, i) => ({
			hash: hash(i < 3 ? 1 : 4),
			author: i < 3 ? 'Sam Lee' : 'Alex Rivera',
			time: now - (i < 3 ? 3600 : 9_000_000),
			summary: i < 3 ? 'Add file tabs' : 'Fix the stale diff',
			committed: true,
		})),
	search_text: [{ path: 'frontend/greet.ts', line: 1, text: "export function greet(name = 'world') {" }],
	get_console: console,
	recent_repos: [repo.root, '/Users/sam/code/dotfiles', '/Users/sam/code/blog'],
	forget_recent: [repo.root],
	cli_missing: true,
};

export function handle(command: string, payload?: InvokeArgs): unknown {
	if (command === 'plugin:app|version') {
		return '0.1.0';
	}
	if (command !== 'call') {
		return null;
	}
	return replies[(payload as { cmd: string }).cmd] ?? null;
}
