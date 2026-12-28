import { expect, test } from 'bun:test';
import { Chunk } from '@codemirror/merge';
import { Text } from '@codemirror/state';
import { displayRows, hunkRows } from './rows';

function diff(a: string, b: string) {
	const old = Text.of(a.split('\n')),
		doc = Text.of(b.split('\n'));
	const model = displayRows(doc, old, Chunk.build(old, doc));
	return model.read({ first: 0, last: model.size - 1 }).map((r) => [r.old, r.current, r.text]);
}
test('context after replacement retains both offsets', () => {
	expect(diff('a\nb\nc\nd\n', 'a\nB\nd\n')).toEqual([
		[1, 1, 'a'],
		[2, undefined, 'b'],
		[3, undefined, 'c'],
		[undefined, 2, 'B'],
		[4, 3, 'd'],
	]);
});
test('one-sided files omit the synthetic EOF row', () => {
	expect(diff('gone\n', '')).toEqual([[1, undefined, 'gone']]);
	expect(diff('', 'new')).toEqual([[undefined, 1, 'new']]);
	expect(diff('a\n', 'a\nb\n')).toEqual([
		[1, 1, 'a'],
		[undefined, 2, 'b'],
	]);
	expect(diff('a\nb', 'a')).toEqual([
		[1, undefined, 'a'],
		[2, undefined, 'b'],
		[undefined, 1, 'a'],
	]);
});
test('hunks consume only patch rows and preserve indentation', () => {
	expect(
		hunkRows({ header: '@@ -7 +8,2 @@ fn', lines: ['-a\r', '+ b\r', '+c', '\\ No newline at end of file'] }),
	).toEqual([
		{ old: 7, text: 'a' },
		{ current: 8, text: ' b' },
		{ current: 9, text: 'c' },
	]);
	expect(hunkRows({ header: '@@ -0,0 +1 @@', lines: ['+z'] })).toEqual([{ current: 1, text: 'z' }]);
	expect(hunkRows({ header: '@@ -1,2 +1 @@', lines: ['-a', ' b'] })).toEqual([
		{ old: 1, text: 'a' },
		{ old: 2, current: 1, text: 'b' },
	]);
});
