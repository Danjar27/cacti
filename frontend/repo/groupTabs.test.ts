import { expect, test } from 'bun:test';
import { groupTabs, moveTab } from './groupTabs';

const tab = (id: string, root: string | null) => ({ id, root });
const links = { '/a/.worktrees/x': { main: '/a', branch: 'x' } };
const shape = (tabs: ReturnType<typeof tab>[]) =>
	groupTabs(tabs, links).map((g) => [g.main, g.tabs.map((t) => t.id).join()]);

test('a worktree joins its project, which leads the group', () => {
	expect(shape([tab('x', '/a/.worktrees/x'), tab('b', '/b'), tab('a', '/a')])).toEqual([
		['/a', 'a,x'],
		[null, 'b'],
	]);
});

test('a worktree without its project open still forms a group', () => {
	expect(shape([tab('x', '/a/.worktrees/x')])).toEqual([['/a', 'x']]);
});

test('tabs without worktrees stay apart', () => {
	expect(shape([tab('1', '/b'), tab('2', '/b'), tab('3', null)])).toEqual([
		[null, '1'],
		[null, '2'],
		[null, '3'],
	]);
});

test('dragging moves a whole group, or a worktree among its siblings', () => {
	const siblings = { ...links, '/a/.worktrees/y': { main: '/a', branch: 'y' } };
	const tabs = [tab('a', '/a'), tab('x', '/a/.worktrees/x'), tab('y', '/a/.worktrees/y'), tab('b', '/b')];
	const after = (from: string, to: string) =>
		moveTab(tabs, siblings, from, to)
			.map((t) => t.id)
			.join();
	expect(after('b', 'x')).toBe('b,a,x,y');
	expect(after('x', 'b')).toBe('b,a,x,y');
	expect(after('y', 'x')).toBe('a,y,x,b');
});
