import { describe, expect, test } from 'bun:test';
import type { GraphRow } from '../bindings/GraphRow';
import { rowPaths } from './graphPaths';

const row = (p: Partial<GraphRow>): GraphRow => ({
	lane: 0,
	color: 0,
	is_merge: false,
	merges_in: [],
	edges: [],
	...p,
});

describe('rowPaths', () => {
	test('pass-through edge is a vertical line from center to bottom', () => {
		const paths = rowPaths(row({ edges: [{ from_lane: 0, to_lane: 0, color: 0 }] }), 14, 22);
		expect(paths).toEqual([{ d: 'M7 11 V22', color: 0 }]);
	});

	test('branching edge curves from lane 0 center to lane 1 bottom', () => {
		const [p] = rowPaths(row({ edges: [{ from_lane: 0, to_lane: 1, color: 2 }] }), 14, 22);
		expect(p.d.startsWith('M7 11')).toBe(true);
		expect(p.d.endsWith('21 22')).toBe(true);
		expect(p.color).toBe(2);
	});

	test('incoming line from previous row and merges_in curves', () => {
		const prev = row({
			edges: [
				{ from_lane: 0, to_lane: 0, color: 0 },
				{ from_lane: 1, to_lane: 1, color: 1 },
			],
		});
		const cur = row({ merges_in: [{ from_lane: 1, to_lane: 0, color: 1 }] });
		const paths = rowPaths(cur, 14, 22, prev);
		expect(paths).toContainEqual({ d: 'M7 0 V11', color: 0 });
		const merge = paths.find((p) => p.color === 1)!;
		expect(merge.d.startsWith('M21 0')).toBe(true);
		expect(merge.d.endsWith('7 11')).toBe(true);
	});

	test('pass-through lanes of the previous row continue through the top half', () => {
		const prev = row({
			edges: [
				{ from_lane: 0, to_lane: 0, color: 0 },
				{ from_lane: 1, to_lane: 1, color: 1 },
			],
		});
		const cur = row({ lane: 0, edges: [{ from_lane: 1, to_lane: 1, color: 1 }] });
		expect(rowPaths(cur, 14, 22, prev)).toContainEqual({ d: 'M21 0 V11', color: 1 });
	});
});
