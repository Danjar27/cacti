import type { Branch } from '../bindings/Branch';

/** The branch the log isolates when a repo opens: main, else master, else the current branch; null shows all. */
export function defaultLogBranch(refs: Branch[]): string | null {
	const local = refs.filter((r) => r.kind === 'LocalBranch');
	return (
		(local.find((r) => r.name === 'main') ?? local.find((r) => r.name === 'master') ?? local.find((r) => r.is_current))
			?.name ?? null
	);
}
