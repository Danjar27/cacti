import { expect, test } from 'bun:test';
import { landing } from './sortable';

// A tall group between two single tiles.
const boxes = [
	{ top: 0, bottom: 40 },
	{ top: 44, bottom: 132 },
	{ top: 136, bottom: 176 },
];

test('an item moves once its leading edge passes a neighbour’s middle', () => {
	expect(landing(boxes, 0, 40)).toBe(0);
	expect(landing(boxes, 0, 60)).toBe(1);
	expect(landing(boxes, 0, 136)).toBe(2);
	expect(landing(boxes, 2, -40)).toBe(2);
	expect(landing(boxes, 2, -60)).toBe(1);
	expect(landing(boxes, 2, -136)).toBe(0);
});
