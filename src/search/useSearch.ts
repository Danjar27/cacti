import { useEffect, useMemo, useState } from 'react';
import * as api from '../api';
import type { Branch } from '../bindings/Branch';
import type { Commit } from '../bindings/Commit';
import type { Stash } from '../bindings/Stash';
import type { TextHit } from '../bindings/TextHit';
import type { TreeFile } from '../bindings/TreeFile';
import { useHidden } from '../files/useHidden';
import type { Section } from '../settings/SettingsDialog';
import { SETTINGS_INDEX } from './settingsIndex';

export type Scope = 'all' | 'files' | 'settings' | 'git';
export const SCOPES: { id: Scope; label: string }[] = [
	{ id: 'all', label: 'Everywhere' },
	{ id: 'files', label: 'Files' },
	{ id: 'settings', label: 'Settings' },
	{ id: 'git', label: 'Git' },
];

export type Kind = 'Files' | 'Text in files' | 'Settings' | 'Branches' | 'Commits' | 'Stashes';
export type Result = {
	id: string;
	kind: Kind;
	label: string;
	detail?: string;
	path?: string;
	line?: number;
	open: () => void;
};

/** Where a result leads. */
export type Go = {
	file: (path: string, line?: number) => void;
	settings: (section: Section) => void;
	branch: (name: string) => void;
	commit: (hash: string) => void;
	stashes: () => void;
};

const MIN_TEXT = 2;
const DEBOUNCE_MS = 200;

const slash = (p: string) => p.lastIndexOf('/') + 1;
const matcher = (words: string[]) => (s: string) => words.every((w) => s.toLowerCase().includes(w));

function fileResults(kept: TreeFile[], hits: TextHit[], words: string[], cap: number, go: Go): Result[] {
	const match = matcher(words);
	const names = words.length ? kept.filter((f) => match(f.path)).slice(0, cap) : [];
	const paths = new Set(kept.map((f) => f.path));
	return [
		...names.map(
			(f): Result => ({
				id: `f:${f.path}`,
				kind: 'Files',
				label: f.path.slice(slash(f.path)),
				detail: f.path.slice(0, slash(f.path)),
				path: f.path,
				open: () => go.file(f.path),
			}),
		),
		...hits
			.filter((h) => paths.has(h.path))
			.slice(0, cap)
			.map(
				(h): Result => ({
					id: `t:${h.path}:${h.line}`,
					kind: 'Text in files',
					label: h.text,
					detail: `${h.path.slice(slash(h.path))}:${h.line}`,
					path: h.path,
					line: h.line,
					open: () => go.file(h.path, h.line),
				}),
			),
	];
}

/** With no words, the Settings scope lists everything; the other scopes list nothing. */
function settingResults(words: string[], listAll: boolean, cap: number, go: Go): Result[] {
	if (!words.length && !listAll) {
		return [];
	}
	const match = matcher(words);
	return SETTINGS_INDEX.filter((s) => match(s.label))
		.slice(0, cap)
		.map(
			(s): Result => ({
				id: `s:${s.label}`,
				kind: 'Settings',
				label: s.label,
				detail: s.page ? undefined : s.section,
				open: () => go.settings(s.section),
			}),
		);
}

function gitResults(
	refs: Branch[],
	commits: Commit[],
	stashes: Stash[],
	words: string[],
	cap: number,
	go: Go,
): Result[] {
	const match = matcher(words);
	const named = words.length > 0;
	return [
		...(named ? refs.filter((b) => match(b.name)).slice(0, cap) : []).map(
			(b): Result => ({
				id: `b:${b.name}`,
				kind: 'Branches',
				label: b.name,
				open: () => go.branch(b.name),
			}),
		),
		...commits.slice(0, cap).map(
			(c): Result => ({
				id: `c:${c.hash}`,
				kind: 'Commits',
				label: c.subject,
				detail: c.hash.slice(0, 7),
				open: () => go.commit(c.hash),
			}),
		),
		...(named ? stashes.filter((s) => match(s.message)).slice(0, cap) : []).map(
			(s): Result => ({
				id: `st:${s.hash}`,
				kind: 'Stashes',
				label: s.message,
				detail: s.branch,
				open: go.stashes,
			}),
		),
	];
}

/** Everything the palette searches for one project. The in-memory sources load once; text and commit messages are asked of Git as the user types. */
export function useSearch(root: string, scope: Scope, q: string, go: Go) {
	const { keep } = useHidden(root);
	const [files, setFiles] = useState<TreeFile[]>([]);
	const [refs, setRefs] = useState<Branch[]>([]);
	const [stashes, setStashes] = useState<Stash[]>([]);
	const [hits, setHits] = useState<TextHit[]>([]);
	const [commits, setCommits] = useState<Commit[]>([]);
	useEffect(() => {
		api.getTreeFiles().then(setFiles, () => {});
		api.getRefs().then(setRefs, () => {});
		api.getStashes().then(setStashes, () => {});
	}, []);

	const words = useMemo(() => q.toLowerCase().split(/\s+/).filter(Boolean), [q]);
	const wantText = scope === 'all' || scope === 'files';
	const wantCommits = scope === 'all' || scope === 'git';
	useEffect(() => {
		let live = true;
		const query = q.trim();
		const timer = setTimeout(() => {
			if (query.length < MIN_TEXT) {
				setHits([]);
				setCommits([]);
				return;
			}
			api.searchText(query).then(
				(r) => live && setHits(wantText ? r : []),
				() => {},
			);
			api.searchCommits(query).then(
				(r) => live && setCommits(wantCommits ? r : []),
				() => {},
			);
		}, DEBOUNCE_MS);
		return () => {
			live = false;
			clearTimeout(timer);
		};
	}, [q, wantText, wantCommits]);

	const results = useMemo(() => {
		const cap = scope === 'all' ? 5 : 40;
		const kept = files.filter((f) => !f.path.endsWith('/') && keep(f));
		const inFiles = scope === 'all' || scope === 'files';
		const inGit = scope === 'all' || scope === 'git';
		return [
			...(inFiles ? fileResults(kept, hits, words, cap, go) : []),
			...(scope === 'all' || scope === 'settings' ? settingResults(words, scope === 'settings', cap, go) : []),
			...(inGit ? gitResults(refs, commits, stashes, words, cap, go) : []),
		];
	}, [scope, words, files, refs, stashes, hits, commits, keep, go]);
	return { results, words };
}
