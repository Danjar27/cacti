import { useId } from 'react';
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
	const ringGap = useId();
	return (
		<svg width={width} height={ROW_HEIGHT} className="-my-[2px] flex-none overflow-visible" aria-hidden="true">
			{head && (
				<mask id={ringGap} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={ROW_HEIGHT}>
					<rect width={width} height={ROW_HEIGHT} fill="white" />
					<circle cx={cx} cy={cy} r={6.5} />
				</mask>
			)}
			<g mask={head ? `url(#${ringGap})` : undefined}>
				{rowPaths(row, LANE_WIDTH, ROW_HEIGHT, prev).map((p, i) => (
					<path key={i} d={p.d} stroke={color(p.color)} strokeWidth={1.6} fill="none" />
				))}
			</g>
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
