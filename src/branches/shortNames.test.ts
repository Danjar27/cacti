import { expect, test } from 'bun:test';
import type { Branch } from '../bindings/Branch';
import { shortNames } from './shortNames';

const b = (kind: Branch['kind'], name: string) => ({ kind, name }) as Branch;

test('drops folders unless two different branches share the last part', () => {
	const label = shortNames([
		b('LocalBranch', 'feature/solo'),
		b('RemoteBranch', 'origin/feature/solo'),
		b('LocalBranch', 'fix/job'),
		b('LocalBranch', 'proto/job'),
		b('Tag', 'rel/v1'),
	]);
	expect(label(b('LocalBranch', 'feature/solo'))).toBe('solo');
	expect(label(b('RemoteBranch', 'origin/feature/solo'))).toBe('solo');
	expect(label(b('LocalBranch', 'fix/job'))).toBe('fix/job');
	expect(label(b('Tag', 'rel/v1'))).toBe('rel/v1');
});
