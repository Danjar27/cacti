import { describe, expect, test } from 'bun:test';
import type { FileChange } from '../bindings/FileChange';
import type { Status } from '../bindings/Status';
import { DEFAULT_LIST, groupChanges, moveToList } from './changelists';

const f = (path: string, status: FileChange['status'] = 'Modified'): FileChange => ({ path, old_path: null, status });
const st = (p: Partial<Status>): Status => ({ staged: [], unstaged: [], untracked: [], conflicted: [], ...p });

describe('groupChanges', () => {
	test('files go to their list, the rest to the default list', () => {
		const groups = groupChanges(st({ staged: [f('a'), f('b')], unstaged: [f('b'), f('c')] }), {
			lists: [{ name: 'Experiments', paths: ['c', 'gone'] }],
		});
		expect(groups.map((g) => g.name)).toEqual([DEFAULT_LIST, 'Experiments']);
		// b is staged and edited since: one row, on the working-tree side.
		expect(groups[0].entries.map((e) => [e.file.path, e.side])).toEqual([
			['a', 'staged'],
			['b', 'unstaged'],
		]);
		expect(groups[1].entries.map((e) => [e.file.path, e.side])).toEqual([['c', 'unstaged']]);
	});

	test('empty custom lists are still shown, default always first', () => {
		const groups = groupChanges(st({}), { lists: [{ name: 'Later', paths: [] }] });
		expect(groups.map((g) => g.name)).toEqual([DEFAULT_LIST, 'Later']);
	});

	test('missing data means just the default list', () => {
		expect(groupChanges(st({ unstaged: [f('x')] }), null).map((g) => g.name)).toEqual([DEFAULT_LIST]);
	});
});

describe('moveToList', () => {
	test('moves paths out of other lists and into the target', () => {
		const data = moveToList(
			{
				lists: [
					{ name: 'A', paths: ['x', 'y'] },
					{ name: 'B', paths: [] },
				],
			},
			['x'],
			'B',
		);
		expect(data.lists).toEqual([
			{ name: 'A', paths: ['y'] },
			{ name: 'B', paths: ['x'] },
		]);
	});

	test('moving to the default list just removes from custom lists', () => {
		const data = moveToList({ lists: [{ name: 'A', paths: ['x'] }] }, ['x'], DEFAULT_LIST);
		expect(data.lists).toEqual([{ name: 'A', paths: [] }]);
	});

	test('moving to a new list creates it', () => {
		const data = moveToList({ lists: [] }, ['x'], 'New');
		expect(data.lists).toEqual([{ name: 'New', paths: ['x'] }]);
	});
});
