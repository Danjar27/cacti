import type { FileChange } from '../bindings/FileChange';
import type { Status } from '../bindings/Status';

export const DEFAULT_LIST = 'Changes';

/** Persisted per repository (see `set_changelists`). Paths not in any list belong to DEFAULT_LIST. */
export type ChangelistData = { lists: { name: string; paths: string[] }[] };
export type Group = { name: string; staged: FileChange[]; unstaged: FileChange[] };

export const normalize = (raw: unknown): ChangelistData =>
	raw && typeof raw === 'object' && Array.isArray((raw as ChangelistData).lists)
		? (raw as ChangelistData)
		: { lists: [] };

export function groupChanges(status: Status, data: ChangelistData | null): Group[] {
	const lists = normalize(data).lists;
	const owner = new Map<string, string>();
	for (const l of lists) {
		for (const p of l.paths) {
			owner.set(p, l.name);
		}
	}
	const groups: Group[] = [DEFAULT_LIST, ...lists.map((l) => l.name)].map((name) => ({
		name,
		staged: [],
		unstaged: [],
	}));
	const byName = new Map(groups.map((g) => [g.name, g]));
	const place = (f: FileChange, side: 'staged' | 'unstaged') =>
		byName.get(owner.get(f.path) ?? DEFAULT_LIST)![side].push(f);
	for (const f of status.staged) {
		place(f, 'staged');
	}
	for (const f of status.unstaged) {
		place(f, 'unstaged');
	}
	return groups;
}

export function moveToList(data: ChangelistData, paths: string[], target: string): ChangelistData {
	const moving = new Set(paths);
	const lists = normalize(data).lists.map((l) => ({ ...l, paths: l.paths.filter((p) => !moving.has(p)) }));
	if (target !== DEFAULT_LIST) {
		const l = lists.find((x) => x.name === target);
		if (l) {
			l.paths.push(...paths);
		} else {
			lists.push({ name: target, paths: [...paths] });
		}
	}
	return { lists };
}
