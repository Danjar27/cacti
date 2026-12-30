import { useCallback, useEffect, useState } from 'react';
import * as api from '../api';
import { useOnChange } from '../useOnChange';
import type { Links } from './groupTabs';

const KEY = 'cacti:worktree-links';

/** Kept across launches, so restored worktrees are grouped from the first frame. */
const cached = (): Links => {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
	} catch {
		return {};
	}
};

/** Which of these project folders are worktrees, asked again whenever `stamp` moves. `learn` adds what is already known. */
export function useWorktreeLinks(roots: string[], stamp: string) {
	const [links, setLinks] = useState(cached);
	const learn = useCallback((found: Links) => setLinks((old) => ({ ...old, ...found })), []);
	useEffect(() => localStorage.setItem(KEY, JSON.stringify(links)), [links]);
	useOnChange(JSON.stringify([roots, stamp]), () => {
		let live = true;
		Promise.all(roots.map(async (root) => [root, await api.worktreeOf(root).catch(() => null)] as const)).then(
			(found) => live && learn(Object.fromEntries(found)),
		);
		return () => {
			live = false;
		};
	});
	return [links, learn] as const;
}
