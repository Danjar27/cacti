import { useRef, useState } from 'react';
import { pick } from '../branches/pick';

/** Rows picked with ⌘ or Shift. `sel`, the open file, is picked while there are no marks. */
export function useMarks(sel: string | null) {
	const [marked, setMarked] = useState<string[]>([]);
	// Where a Shift range starts.
	const anchor = useRef<string | null>(null);
	/** True when the click only changed the picked rows, so the row must not open. */
	const mark = (path: string, e: React.MouseEvent) => {
		// The rows as they are on screen, so a range follows open folders and search results.
		const rows = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[data-path]') ?? [];
		const order = Array.from(rows, (r) => r.dataset.path as string);
		const next = pick(e, marked, anchor.current ?? sel, path, order);
		setMarked(next?.marked ?? []);
		anchor.current = next?.anchor ?? path;
		return next !== null;
	};
	const isPicked = (path: string) => (marked.length ? marked.includes(path) : sel === path);
	const clear = (from?: string) => {
		setMarked([]);
		anchor.current = from ?? anchor.current;
	};
	return { marked, mark, isPicked, clear };
}
