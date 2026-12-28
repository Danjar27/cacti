import { expect, test } from 'bun:test';
import type { Commit } from '../bindings/Commit';
import { rewordSteps } from './rewordSteps';

test('rewords only the oldest commit and picks the rest in order', () => {
	const plan = [{ hash: 'a' }, { hash: 'b' }] as Array<Commit>;

	expect(rewordSteps(plan, 'new')).toEqual([
		{ action: 'Reword', hash: 'a', message: 'new' },
		{ action: 'Pick', hash: 'b', message: null },
	]);
});
