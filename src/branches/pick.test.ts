import { expect, test } from 'bun:test';
import { pick } from './pick';

const none = { shiftKey: false, metaKey: false, ctrlKey: false };
const order = ['a', 'b', 'c', 'd'];

test('shift marks the range from the anchor, either direction', () => {
	expect(pick({ ...none, shiftKey: true }, [], 'b', 'd', order)?.marked).toEqual(['b', 'c', 'd']);
	expect(pick({ ...none, shiftKey: true }, [], 'c', 'a', order)?.marked).toEqual(['a', 'b', 'c']);
});

test('command toggles, starting from the selected branch', () => {
	expect(pick({ ...none, metaKey: true }, [], 'a', 'c', order)?.marked).toEqual(['a', 'c']);
	expect(pick({ ...none, metaKey: true }, ['a', 'c'], 'c', 'c', order)?.marked).toEqual(['a']);
});

test('a plain click is not a pick', () => {
	expect(pick(none, ['a'], 'a', 'b', order)).toBeNull();
});
