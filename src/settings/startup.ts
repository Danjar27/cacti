const RESTORE = 'cacti:restore-projects';
const OPEN = 'cacti:open-projects';

const read = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};

/** Reopen the projects that were open at quit. On unless switched off. */
export const restoreEnabled = () => read(RESTORE) !== 'off';
export const setRestoreEnabled = (on: boolean) => localStorage.setItem(RESTORE, on ? 'on' : 'off');

/** The project roots open when the app last changed tabs; empty with the option off. */
export function savedProjects(): string[] {
	try {
		const roots = JSON.parse(read(OPEN) ?? '[]');
		return restoreEnabled() && Array.isArray(roots) ? roots.filter((r) => typeof r === 'string') : [];
	} catch {
		return [];
	}
}

export const saveProjects = (roots: string[]) => localStorage.setItem(OPEN, JSON.stringify(roots));
