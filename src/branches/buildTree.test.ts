import { describe, expect, test } from 'bun:test';
import { buildTree } from './buildTree';

describe('buildTree', () => {
	test('folders before leaves, alphabetical, nested', () => {
		const t = buildTree(['main', 'feat/b', 'feat/a', 'backup/x/y']);
		expect(t.map((n) => n.label)).toEqual(['backup', 'feat', 'main']);
		expect(t[1].children.map((n) => n.label)).toEqual(['a', 'b']);
		expect(t[1].children[0].fullName).toBe('feat/a');
		expect(t[0].children[0].label).toBe('x');
		expect(t[0].children[0].children[0].fullName).toBe('backup/x/y');
		expect(t[2].fullName).toBe('main');
		expect(t[1].fullName).toBeUndefined();
	});

	test('the first branch leads the leaves of its folder', () => {
		const t = buildTree(['feat/a', 'feat/z', 'feat/sub/q'], 'feat/z');
		expect(t[0].children.map((n) => n.label)).toEqual(['sub', 'z', 'a']);
	});
});

import { compactTree } from './buildTree';

describe('compactTree', () => {
	test('merges single-child folder chains', () => {
		const t = compactTree(buildTree(['a/b/c/x.txt', 'a/b/c/y.txt', 'top.txt']));
		expect(t.map((n) => n.label)).toEqual(['a/b/c', 'top.txt']);
		expect(t[0].children.map((n) => n.fullName)).toEqual(['a/b/c/x.txt', 'a/b/c/y.txt']);
	});

	test('keeps folders with several children', () => {
		const t = compactTree(buildTree(['a/x.txt', 'a/b/y.txt']));
		expect(t[0].label).toBe('a');
		expect(t[0].children.map((n) => n.label)).toEqual(['b', 'x.txt']);
	});
});
