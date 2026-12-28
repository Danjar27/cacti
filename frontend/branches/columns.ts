// Log columns, remembered per repository. The subject is always shown.
export const COLUMNS = [
	{ key: 'graph', label: 'Graph' },
	{ key: 'branches', label: 'Branches' },
	{ key: 'tags', label: 'Tags' },
	{ key: 'hash', label: 'Hash' },
	{ key: 'author', label: 'Author' },
	{ key: 'date', label: 'Date' },
] as const;

export type Column = (typeof COLUMNS)[number]['key'];
export type Shown = Record<Column, boolean>;

const storageKey = (root: string) => `cacti:columns:${root}`;
const ALL = Object.fromEntries(COLUMNS.map((c) => [c.key, true])) as Shown;

export const loadColumns = (root: string): Shown => {
	try {
		return { ...ALL, ...JSON.parse(localStorage.getItem(storageKey(root)) ?? '{}') };
	} catch {
		return ALL;
	}
};
export const saveColumns = (root: string, shown: Shown) =>
	localStorage.setItem(storageKey(root), JSON.stringify(shown));
