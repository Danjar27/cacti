import { useEffect, useState } from 'react';
import { isHidden, loadHidden, saveHidden } from '../settings/hidden';
import type { MenuItem } from '../ui/ContextMenu';

/** The project's hidden Files-tab paths, with their persistence. */
export function useHidden(root: string) {
	const [hidden, setHidden] = useState<string[]>([]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: hidden paths belong to the project.
	useEffect(() => setHidden(loadHidden(root)), [root]);
	const update = (next: string[]) => {
		setHidden(next);
		saveHidden(root, next);
	};
	const menuItem = (path: string): MenuItem => {
		const p = path.replace(/\/$/, '');
		if (isHidden(path, hidden)) {
			return { label: 'Unhide', onClick: () => update(hidden.filter((h) => h !== p)) };
		}
		return { label: 'Hide', onClick: () => update([...hidden, p]) };
	};
	return { hidden, menuItem };
}
