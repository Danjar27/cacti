import { useCallback, useEffect, useState } from 'react';
import type { TreeFile } from '../bindings/TreeFile';
import { HIDDEN_CHANGED, isHidden, loadHidden, saveHidden, untrackedShown } from '../settings/hidden';
import type { MenuItem } from '../ui/ContextMenu';
import { toast } from '../ui/Toast';

const settings = () => window.dispatchEvent(new CustomEvent('cacti:settings', { detail: 'files' }));

/** What the Files tab leaves out: hidden paths (this project's and global), and untracked files when switched off. */
export function useHidden(root: string) {
	const read = () => [...loadHidden('project', root), ...loadHidden('global', root)];
	const [hidden, setHidden] = useState<string[]>(read);
	const [untracked, setUntracked] = useState(untrackedShown);
	// biome-ignore lint/correctness/useExhaustiveDependencies: read only depends on the project.
	useEffect(() => {
		const sync = () => {
			setHidden(read());
			setUntracked(untrackedShown());
		};
		sync();
		window.addEventListener(HIDDEN_CHANGED, sync);
		return () => window.removeEventListener(HIDDEN_CHANGED, sync);
	}, [root]);
	const keep = useCallback(
		(f: TreeFile) => (untracked || !f.untracked) && !isHidden(f.path, hidden),
		[untracked, hidden],
	);
	const menuItem = (...paths: string[]): MenuItem => ({
		label: paths.length > 1 ? `Hide ${paths.length} items` : 'Hide',
		onClick: () => {
			const added = paths.map((p) => p.replace(/\/$/, ''));
			const before = loadHidden('project', root);
			saveHidden('project', root, [...before, ...added]);
			const what = added.length > 1 ? `${added.length} items` : added[0];
			toast(`Hid ${what}`, 'ok', [
				{
					label: 'Undo',
					onClick: () =>
						saveHidden(
							'project',
							root,
							loadHidden('project', root).filter((h) => !added.includes(h)),
						),
				},
				{ label: 'Manage in Settings', onClick: settings },
			]);
		},
	});
	return { keep, menuItem };
}
