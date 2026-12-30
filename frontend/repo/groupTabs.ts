import type { WorktreeOf } from '../bindings/WorktreeOf';

export type Links = Record<string, WorktreeOf | null | undefined>;

/**
 * Rail order: a project and its worktrees sit together, the project first, where the earliest of them
 * was opened. `main` is null for a project with no worktree open.
 */
export function groupTabs<T extends { id: string; root: string | null }>(tabs: T[], links: Links) {
	const parentOf = (t: T) => links[t.root ?? '']?.main;
	const parents = new Set(tabs.map(parentOf));
	const groups = new Map<string, { key: string; main: string | null; tabs: T[] }>();
	for (const t of tabs) {
		const main = parentOf(t) ?? (t.root && parents.has(t.root) ? t.root : null);
		const key = main ?? t.id;
		const group = groups.get(key) ?? { key, main, tabs: [] };
		group.tabs.push(t);
		groups.set(key, group);
	}
	return [...groups.values()].map((g) => ({
		...g,
		tabs: [...g.tabs].sort((a, b) => Number(!!parentOf(a)) - Number(!!parentOf(b))),
	}));
}

const move = <T>(list: T[], from: number, to: number) => {
	const next = [...list];
	next.splice(to, 0, ...next.splice(from, 1));
	return next;
};

/** The tabs after dragging `from` onto `to`: within a group it reorders, otherwise the whole group moves. */
export function moveTab<T extends { id: string; root: string | null }>(
	tabs: T[],
	links: Links,
	from: string,
	to: string,
) {
	const groups = groupTabs(tabs, links).map((g) => g.tabs);
	const groupOf = (id: string) => groups.findIndex((g) => g.some((t) => t.id === id));
	const a = groupOf(from);
	const b = groupOf(to);
	if (a < 0 || b < 0) {
		return tabs;
	}
	if (a !== b) {
		return move(groups, a, b).flat();
	}
	const at = (id: string) => groups[a].findIndex((t) => t.id === id);
	groups[a] = move(groups[a], at(from), at(to));
	return groups.flat();
}
