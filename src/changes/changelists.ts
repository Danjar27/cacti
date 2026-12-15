import type { FileChange } from '../bindings/FileChange';
import type { Status } from '../bindings/Status';

export const DEFAULT_LIST = 'Changes';

/** Persisted per repository (see `set_changelists`). Paths not in any list belong to DEFAULT_LIST. */
export type ChangelistData = { lists: { name: string; paths: string[] }[] };
/** A changed file as the list shows it: once, on the side where it still differs (the working tree wins). */
export type Entry = { file: FileChange; side: 'staged' | 'unstaged' };
export type Group = { name: string; entries: Entry[] };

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
	const groups: Group[] = [DEFAULT_LIST, ...lists.map((l) => l.name)].map((name) => ({ name, entries: [] }));
	const byName = new Map(groups.map((g) => [g.name, g]));
	// A file both staged and edited since appears once; setting it again keeps its place.
	const merged = new Map<string, Entry>();
	for (const file of status.staged) {
		merged.set(file.path, { file, side: 'staged' });
	}
	for (const file of status.unstaged) {
		merged.set(file.path, { file, side: 'unstaged' });
	}
	for (const e of merged.values()) {
		byName.get(owner.get(e.file.path) ?? DEFAULT_LIST)?.entries.push(e);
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
