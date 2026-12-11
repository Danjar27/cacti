import type { GraphRow } from '../bindings/GraphRow';

export type GraphPath = { d: string; color: number };

export const LANE_COLORS = ['#6eadfe', '#f1b33f', '#50cd90', '#e884b4', '#b4a5ff', '#5fc7bc', '#f09a6e', '#c3d16f'];
export const ROW_HEIGHT = 28;
export const LANE_WIDTH = 14;

export const laneX = (lane: number, w: number) => lane * w + w / 2;

/** SVG paths for one row: top half continues `prev`'s edges, bottom half draws this row's edges. */
export function rowPaths(row: GraphRow, w: number, h: number, prev?: GraphRow): GraphPath[] {
	const mid = h / 2;
	const out: GraphPath[] = [];
	const mergingFrom = new Set(row.merges_in.map((e) => e.from_lane));
	const seen = new Set<number>();
	for (const e of prev?.edges ?? []) {
		if (seen.has(e.to_lane) || mergingFrom.has(e.to_lane)) {
			continue;
		}
		seen.add(e.to_lane);
		out.push({ d: `M${laneX(e.to_lane, w)} 0 V${mid}`, color: e.color });
	}
	for (const e of row.merges_in) {
		const x1 = laneX(e.from_lane, w);
		const x2 = laneX(e.to_lane, w);
		out.push({ d: `M${x1} 0 C${x1} ${mid} ${x2} 0 ${x2} ${mid}`, color: e.color });
	}
	for (const e of row.edges) {
		const x1 = laneX(e.from_lane, w);
		const x2 = laneX(e.to_lane, w);
		const d = x1 === x2 ? `M${x1} ${mid} V${h}` : `M${x1} ${mid} C${x1} ${h} ${x2} ${mid} ${x2} ${h}`;
		out.push({ d, color: e.color });
	}
	return out;
}
