import { useState } from 'react';
import { useOnChange } from '../useOnChange';
import { type Column, loadColumns, type Shown, saveColumns } from './columns';

/** The log's shown columns, shared by a repository's worktrees through `main`, its main folder. */
export function useColumns(main: string | undefined, version: number) {
	const [shown, setShown] = useState<Shown>(() => loadColumns(''));
	// Reread with `version` too: another tab may have changed them.
	useOnChange(`${main} ${version}`, () => {
		if (main) {
			setShown(loadColumns(main));
		}
	});
	const toggle = (key: Column) => {
		if (main) {
			const next = { ...shown, [key]: !shown[key] };
			setShown(next);
			saveColumns(main, next);
		}
	};
	return [shown, toggle] as const;
}
