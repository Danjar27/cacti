import { useEffect, useRef, useState } from 'react';

/** Which folders of the file tree are open, and revealing a file in it. */
export function useFolders() {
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
	// Every render: the tree may still be loading.
	useEffect(() => {
		const row = revealing && list.current?.querySelector(`[data-path="${CSS.escape(revealing)}"]`);
		if (row) {
			row.scrollIntoView({ block: 'center' });
			setRevealing(null);
		}
	});
	return { list, openFolders, toggle, reveal };
}
