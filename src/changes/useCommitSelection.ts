import { useEffect, useRef, useState } from 'react';
import { attempt } from '../actions';
import * as api from '../api';
import type { Status } from '../bindings/Status';

/**
 * The files the next commit will contain, as checkboxes (the index is only a means to that).
 * Starts as whatever is already staged; after that only the user changes it.
 */
export function useCommitSelection(status: Status) {
	const [checked, setChecked] = useState<Set<string>>(new Set());
	const seeded = useRef(false);

	useEffect(() => {
		const present = new Set([...status.staged, ...status.unstaged, ...status.untracked].map((f) => f.path));
		if (!seeded.current && present.size === 0) {
			return;
		}
		setChecked((c) => {
			const base = seeded.current ? c : new Set(status.staged.map((f) => f.path));
			seeded.current = true;
			return new Set([...base].filter((p) => present.has(p)));
		});
	}, [status]);

	const check = (paths: string[], on: boolean) =>
		setChecked((c) => {
			const next = new Set(c);
			for (const p of paths) {
				if (on) {
					next.add(p);
				} else {
					next.delete(p);
				}
			}
			return next;
		});

	// Brings the index in line with the checkboxes before committing.
	// ponytail: a file already staged stays as staged, so hunks staged in the diff are kept, not overwritten.
	const prepareCommit = () =>
		attempt(async () => {
			const staged = new Set(status.staged.map((f) => f.path));
			const add = [...checked].filter((p) => !staged.has(p));
			const drop = [...staged].filter((p) => !checked.has(p));
			if (add.length) {
				await api.stage(add);
			}
			if (drop.length) {
				await api.unstage(drop);
			}
		});

	return { checked, check, prepareCommit };
}
