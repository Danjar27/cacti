const key = (root: string) => `cacti:hidden:${root}`;

/** Paths the user hid from the Files tab, kept per project. */
export function loadHidden(root: string): string[] {
	try {
		return JSON.parse(localStorage.getItem(key(root)) ?? '[]');
	} catch {
		return [];
	}
}

export const saveHidden = (root: string, paths: string[]) => localStorage.setItem(key(root), JSON.stringify(paths));

/** A path is hidden when it, or a folder above it, was hidden. Folder paths may end with a slash. */
export function isHidden(path: string, hidden: string[]) {
	const p = path.replace(/\/$/, '');
	return hidden.some((h) => p === h || p.startsWith(`${h}/`));
}
