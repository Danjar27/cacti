export type Scope = 'project' | 'global';

const key = (scope: Scope, root: string) => (scope === 'global' ? 'cacti:hidden' : `cacti:hidden:${root}`);
const SHOWN = 'cacti:untracked';
const CHANGED = 'cacti:hidden';

/** Paths hidden from the Files tab: for one project, or for every project. */
export function loadHidden(scope: Scope, root: string): string[] {
	try {
		return JSON.parse(localStorage.getItem(key(scope, root)) ?? '[]');
	} catch {
		return [];
	}
}

export function saveHidden(scope: Scope, root: string, paths: string[]) {
	localStorage.setItem(key(scope, root), JSON.stringify(paths));
	window.dispatchEvent(new Event(CHANGED));
}

/** A path is hidden when it, or a folder above it, was hidden. Folder paths may end with a slash. */
export function isHidden(path: string, hidden: string[]) {
	const p = path.replace(/\/$/, '');
	return hidden.some((h) => p === h || p.startsWith(`${h}/`));
}

/** Show untracked and ignored files in the Files tab. On unless switched off. */
export function untrackedShown() {
	try {
		return localStorage.getItem(SHOWN) !== 'off';
	} catch {
		return true;
	}
}

export function setUntrackedShown(on: boolean) {
	localStorage.setItem(SHOWN, on ? 'on' : 'off');
	window.dispatchEvent(new Event(CHANGED));
}

export const HIDDEN_CHANGED = CHANGED;
