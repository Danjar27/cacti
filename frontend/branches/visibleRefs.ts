import type { RefLabel } from '../bindings/RefLabel';

/**
 * Branches first and tags last, so each kind keeps its side. A remote branch on the same commit
 * as its local branch adds nothing, so only the local one shows.
 */
export function visibleRefs(refs: RefLabel[]): RefLabel[] {
	const local = new Set(refs.filter((r) => r.kind === 'LocalBranch').map((r) => r.name));
	return refs
		.filter((r) => r.kind !== 'RemoteBranch' || !local.has(r.name.slice(r.name.indexOf('/') + 1)))
		.sort((a, b) => Number(a.kind === 'Tag') - Number(b.kind === 'Tag'));
}
