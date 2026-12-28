import { useEffect, useState } from 'react';
import SearchPalette from './SearchPalette';
import type { Go } from './useSearch';

/** Opens the palette on `cacti:search`, for the visible project only. */
export default function SearchHost({ root, active, go }: { root: string; active: boolean; go: Go }) {
	const [open, setOpen] = useState(false);
	useEffect(() => {
		const show = () => active && setOpen(true);
		window.addEventListener('cacti:search', show);
		return () => window.removeEventListener('cacti:search', show);
	}, [active]);
	return open ? <SearchPalette root={root} go={go} onClose={() => setOpen(false)} /> : null;
}
