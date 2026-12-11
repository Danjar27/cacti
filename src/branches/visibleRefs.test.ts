import { expect, test } from 'bun:test';
import { visibleRefs } from './visibleRefs';

test('puts tags last and hides a remote branch beside its local one', () => {
	const names = visibleRefs([
		{ kind: 'Tag', name: 'v1' },
		{ kind: 'LocalBranch', name: 'feature/x' },
		{ kind: 'RemoteBranch', name: 'origin/feature/x' },
		{ kind: 'RemoteBranch', name: 'origin/main' },
	]).map((r) => r.name);
	expect(names).toEqual(['feature/x', 'origin/main', 'v1']);
});
