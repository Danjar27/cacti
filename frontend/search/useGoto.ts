import { useEffect, useMemo, useState } from 'react';
import type { Jump } from '../files/FilesTab';
import { OPEN_IN_FILES } from '../files/openInFiles';
import type { Tab } from '../Workspace';
import type { Go } from './useSearch';

/** What the palette's results do: open a file at a line, a Settings page, a branch, a commit or the stashes. */
export function useGoto(
	/** Only the visible project answers the file menus' "Open in Files". */
	active: boolean,
	setTab: (t: Tab) => void,
	setLogBranch: (b: string) => void,
	showCommit: (hash: string) => void,
) {
	const [jump, setJump] = useState<Jump | null>(null);
	const go: Go = useMemo(
		() => ({
			file: (path, line) => {
				setJump({ path, line });
				setTab('files');
			},
			settings: (section) => window.dispatchEvent(new CustomEvent('cacti:settings', { detail: section })),
			branch: (name) => {
				setLogBranch(name);
				setTab('branches');
			},
			commit: showCommit,
			stashes: () => setTab('stashes'),
		}),
		[setTab, setLogBranch, showCommit],
	);
	useEffect(() => {
		if (!active) {
			return;
		}
		const open = (e: Event) => go.file((e as CustomEvent<string>).detail);
		window.addEventListener(OPEN_IN_FILES, open);
		return () => window.removeEventListener(OPEN_IN_FILES, open);
	}, [active, go]);
	return { jump, clearJump: () => setJump(null), go };
}
