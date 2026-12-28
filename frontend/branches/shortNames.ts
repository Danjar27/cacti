import type { Branch } from '../bindings/Branch';
import type { RefLabel } from '../bindings/RefLabel';

const logical = (b: { kind: string; name: string }) =>
	b.kind === 'RemoteBranch' ? b.name.slice(b.name.indexOf('/') + 1) : b.name;
const leaf = (name: string) => name.slice(name.lastIndexOf('/') + 1);

/** Branch labels without their folders, unless two different branches would then read the same. */
export function shortNames(refs: Branch[]): (r: RefLabel) => string {
	const byLeaf = new Map<string, Set<string>>();
	for (const b of refs.filter((r) => r.kind !== 'Tag')) {
		byLeaf.set(leaf(logical(b)), (byLeaf.get(leaf(logical(b))) ?? new Set()).add(logical(b)));
	}
	return (r) => (r.kind === 'Tag' || (byLeaf.get(leaf(logical(r)))?.size ?? 0) > 1 ? r.name : leaf(r.name));
}
