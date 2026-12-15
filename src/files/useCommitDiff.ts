import { useState } from 'react';
import * as api from '../api';
import type { FileDiff } from '../bindings/FileDiff';

type View = { hash: string; oldPath?: string | null; diff: FileDiff | null; error: string | null };

/** The diff of `path` as of a commit, loaded on demand for the file view. */
export function useCommitDiff(path: string | null) {
	const [view, setView] = useState<View | null>(null);
	const open = (hash: string) => {
		const request = { hash, diff: null, error: null };
		setView(request);
		api
			.getCommitDetails(hash)
			.then((d) => {
				const change = d.files.find((f) => f.path === path);
				return change
					? api.getFileDiff(hash, change).then((diff) => ({ diff, oldPath: change.old_path }))
					: Promise.reject('This commit does not change the file.');
			})
			.then((result) => setView((v) => (v === request ? { ...v, ...result } : v)))
			.catch((e) => setView((v) => (v === request ? { ...v, error: String(e) } : v)));
	};
	return { view, open, clear: () => setView(null) };
}
