import { useCallback, useEffect, useState } from 'react';
import type { TreeFile } from '../bindings/TreeFile';
import { HIDDEN_CHANGED, isHidden, loadHidden, saveHidden, untrackedShown } from '../settings/hidden';
import type { MenuItem } from '../ui/ContextMenu';
import { toast } from '../ui/Toast';

const settings = () => window.dispatchEvent(new CustomEvent('cacti:settings', { detail: 'files' }));

const read = (root: string) => [...loadHidden('project', root), ...loadHidden('global', root)];

/** What the Files tab leaves out: hidden paths (this project's and global), and untracked files when switched off. */
export function useHidden(root: string) {
	const [hidden, setHidden] = useState(() => read(root));
	const [untracked, setUntracked] = useState(untrackedShown);
	useEffect(() => {
		const sync = () => {
			setHidden(read(root));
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
