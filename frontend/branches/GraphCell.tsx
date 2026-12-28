import type { GraphRow } from '../bindings/GraphRow';
import { LANE_COLORS, LANE_WIDTH, laneX, ROW_HEIGHT, rowPaths } from './graphPaths';

const color = (c: number) => LANE_COLORS[c % LANE_COLORS.length];

/** The commit graph of one log row: its node and the lines passing through. */
export default function GraphCell({
	row,
	prev,
	width,
	head,
}: {
	row: GraphRow;
	prev?: GraphRow;
	width: number;
	head: boolean;
}) {
	const cx = laneX(row.lane, LANE_WIDTH);
	const cy = ROW_HEIGHT / 2;
	return (
		<svg width={width} height={ROW_HEIGHT} className="-my-[2px] flex-none overflow-visible" aria-hidden="true">
			{rowPaths(row, LANE_WIDTH, ROW_HEIGHT, prev).map((p, i) => (
				<path key={i} d={p.d} stroke={color(p.color)} strokeWidth={1.6} fill="none" />
			))}
			{row.is_merge ? (
				<circle
					cx={cx}
					cy={cy}
					r={4.5}
					fill="var(--color-neutral-container)"
					stroke={color(row.color)}
					strokeWidth={2}
				/>
			) : (
				<circle cx={cx} cy={cy} r={3.5} fill={color(row.color)} />
			)}
			{head && <circle cx={cx} cy={cy} r={6.5} fill="none" stroke={color(row.color)} strokeWidth={1.2} />}
		</svg>
	);
}
