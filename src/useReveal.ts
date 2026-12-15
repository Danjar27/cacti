import { useState } from 'react';

/** A commit another tab wants the Branches tab to select when it opens. */
export function useReveal(openBranches: () => void) {
	const [reveal, setReveal] = useState<string | null>(null);
	return {
		reveal,
		clear: () => setReveal(null),
		show: (hash: string) => {
			setReveal(hash);
			openBranches();
		},
	};
}
