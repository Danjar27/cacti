import { useEffect, useRef, useState } from 'react';

/** Which folders of the file tree are open, and revealing a file in it. `tree` re-runs a reveal once it has loaded. */
export function useFolders(tree: unknown) {
	const [openFolders, setOpenFolders] = useState<ReadonlySet<string>>(new Set());
	// The path waiting to be scrolled to, until its row exists.
	const [revealing, setRevealing] = useState<string | null>(null);
	const list = useRef<HTMLDivElement>(null);
	const toggle = (folder: string) =>
		setOpenFolders((old) => {
			const next = new Set(old);
			if (!next.delete(folder)) {
				next.add(folder);
			}
			return next;
		});
	/** Opens the folders above a file, then scrolls to it. */
	const reveal = (path: string) => {
		const parts = path.split('/');
		setOpenFolders((old) => new Set([...old, ...parts.slice(1).map((_, i) => parts.slice(0, i + 1).join('/'))]));
		setRevealing(path);
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: the tree may still be loading.
	useEffect(() => {
		const row = revealing && list.current?.querySelector(`[data-path="${CSS.escape(revealing)}"]`);
		if (row) {
			row.scrollIntoView({ block: 'center' });
			setRevealing(null);
		}
	}, [revealing, tree]);
	return { list, openFolders, toggle, reveal };
}
