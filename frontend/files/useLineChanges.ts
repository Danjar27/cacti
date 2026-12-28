import { useEffect, useState } from 'react';
import * as api from '../api';
import type { LineChange } from '../bindings/LineChange';

/** Lines gained and lost per changed file, reloaded when `revision` or `stamp` moves. */
export function useLineChanges(revision: string | null | undefined, stamp: number) {
	const [lines, setLines] = useState(new Map<string, LineChange>());
	// biome-ignore lint/correctness/useExhaustiveDependencies: HEAD and the stamp mark new counts.
	useEffect(() => {
		let live = true;
		api.getLineChanges().then(
			(result) => live && setLines(new Map(result.map((l) => [l.path, l]))),
			() => live && setLines(new Map()),
		);
		return () => {
			live = false;
		};
	}, [revision, stamp]);
	return lines;
}
