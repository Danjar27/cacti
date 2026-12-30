import { useState } from 'react';
import * as api from '../api';
import type { LineChange } from '../bindings/LineChange';
import { useOnChange } from '../useOnChange';

/** Lines gained and lost per changed file, reloaded when `revision` or `stamp` moves. */
export function useLineChanges(revision: string | null | undefined, stamp: number) {
	const [lines, setLines] = useState(new Map<string, LineChange>());
	useOnChange(`${revision} ${stamp}`, () => {
		let live = true;
		api.getLineChanges().then(
			(result) => live && setLines(new Map(result.map((l) => [l.path, l]))),
			() => live && setLines(new Map()),
		);
		return () => {
			live = false;
		};
	});
	return lines;
}
