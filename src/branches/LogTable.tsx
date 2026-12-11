import { TagIcon } from '@phosphor-icons/react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api';
import type { LogRow } from '../bindings/LogRow';
import type { RefLabel } from '../bindings/RefLabel';
import { cn } from '../ui/cn';
import { empty, errorText, mono, scroll } from '../ui/styles';
import GraphCell from './GraphCell';
import { LANE_WIDTH, ROW_HEIGHT } from './graphPaths';

const PAGE = 500;
const MAX_GRAPH_LANES = 12;
const REF: Record<RefLabel['kind'], string> = {
	LocalBranch: 'border-[#5a4fb0] text-[#a99bff]',
	RemoteBranch: 'border-control text-subtle',
	Tag: 'border-[#2d6a64] text-[#4fb3a9]',
	Head: 'border-white font-semibold text-white',
};

type Props = {
	/** Changes whenever the log must reload. */
	version: string;
	/** Show only this branch's history; null for all branches. */
	branch: string | null;
	selected: string | null;
	onSelect: (hash: string) => void;
	jumpTo: string | null;
	onContext?: (row: LogRow, e: React.MouseEvent) => void;
	filter: string;
};

export default function LogTable({ version, branch, selected, onSelect, jumpTo, onContext, filter }: Props) {
	const [rows, setRows] = useState<LogRow[]>([]);
	const [done, setDone] = useState(false);
	const [error, setError] = useState<string | null>(null);
	// Each reload starts a new generation; pages from an older one are discarded, so a reload never waits on or mixes with a stale load.
	const gen = useRef(0);
	const loading = useRef(-1);
	const scroller = useRef<HTMLDivElement>(null);

	const loadMore = useCallback(
		async (from: LogRow[]) => {
			const g = gen.current;
			if (loading.current === g) {
				return from;
			}
			loading.current = g;
			try {
				const page = await api.getLog(branch, from.length, PAGE);
				if (g !== gen.current) {
					return from;
				}
				const next = from.concat(page);
				setRows(next);
				setDone(page.length < PAGE);
				setError(null);
				return next;
			} catch (e) {
				if (g === gen.current) {
					setError(String(e));
				}
				return from;
			} finally {
				if (loading.current === g) {
					loading.current = -1;
				}
			}
		},
		[branch],
	);

	useEffect(() => {
		gen.current++;
		setRows([]);
		setDone(false);
		loadMore([]);
	}, [version, loadMore]);

	const q = filter.trim().toLowerCase();
	const visible = useMemo(
		() =>
			q
				? rows.filter(
						(r) =>
							r.commit.subject.toLowerCase().includes(q) ||
							r.commit.hash.startsWith(q) ||
							r.commit.author_name.toLowerCase().includes(q),
					)
				: rows,
		[rows, q],
	);

	const virt = useVirtualizer({
		count: visible.length,
		getScrollElement: () => scroller.current,
		estimateSize: () => ROW_HEIGHT,
		overscan: 20,
	});
	const items = virt.getVirtualItems();

	// Graph width follows the lanes in view (like IntelliJ), capped so subjects stay readable.
	let lanes = 0;
	for (const it of items) {
		const g = visible[it.index]?.graph;
		if (!g) {
			continue;
		}
		lanes = Math.max(lanes, g.lane);
		for (const e of g.edges) {
			lanes = Math.max(lanes, e.from_lane, e.to_lane);
		}
	}
	const graphWidth = q ? 0 : Math.min(lanes + 1, MAX_GRAPH_LANES) * LANE_WIDTH + 6;

	useEffect(() => {
		const last = items[items.length - 1];
		if (!q && last && last.index > rows.length - 100 && !done) {
			loadMore(rows);
		}
	}, [items, rows, done, loadMore, q]);

	// Jump to a commit (e.g. branch click), paging in up to 20 pages to find it.
	useEffect(() => {
		if (!jumpTo) {
			return;
		}
		let cancelled = false;
		(async () => {
			let cur = rows;
			for (let i = 0; i < 20 && !cancelled; i++) {
				const idx = cur.findIndex((r) => r.commit.hash === jumpTo);
				if (idx >= 0) {
					onSelect(jumpTo);
					virt.scrollToIndex(idx, { align: 'center' });
					return;
				}
				if (cur.length && cur.length % PAGE !== 0) {
					return;
				}
				cur = await loadMore(cur);
			}
		})();
		return () => {
			cancelled = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [jumpTo]);

	const onKey = (e: React.KeyboardEvent) => {
		if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
			return;
		}
		e.preventDefault();
		const idx = visible.findIndex((r) => r.commit.hash === selected);
		const next = Math.max(0, Math.min(visible.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1)));
		if (visible[next]) {
			onSelect(visible[next].commit.hash);
			virt.scrollToIndex(next);
		}
	};

	if (error) {
		return <div className={cn(empty, errorText)}>{error}</div>;
	}
	if (done && rows.length === 0) {
		return <div className={empty}>No commits yet</div>;
	}

	return (
		<div className={cn(scroll, 'group/log outline-none')} ref={scroller} tabIndex={0} onKeyDown={onKey}>
			<div style={{ height: virt.getTotalSize(), position: 'relative' }}>
				{items.map((it) => {
					const r = visible[it.index];
					const prev = q ? undefined : visible[it.index - 1]?.graph;
					const isSel = r.commit.hash === selected;
					const meta = cn('flex-none', { 'text-on-selection': isSel, 'text-subtle': !isSel });
					return (
						<div
							key={r.commit.hash}
							className={cn('absolute inset-x-0 flex h-5.5 items-center gap-2 whitespace-nowrap pr-2.5', {
								'bg-selection text-white group-focus/log:bg-selection-focus': isSel,
								'hover:bg-row-hover': !isSel,
							})}
							style={{ transform: `translateY(${it.start}px)` }}
							onClick={() => onSelect(r.commit.hash)}
							onContextMenu={(e) => {
								e.preventDefault();
								onSelect(r.commit.hash);
								onContext?.(r, e);
							}}
						>
							{graphWidth > 0 && <GraphCell row={r.graph} prev={prev} width={graphWidth} head={r.commit.is_head} />}
							<span className="min-w-40 flex-1 overflow-hidden text-ellipsis pl-1">
								<span className={cn({ 'text-fg-strong': r.commit.is_head })}>{r.commit.subject}</span>
							</span>
							<span className="flex max-w-[30%] flex-initial gap-1 overflow-hidden">
								{r.commit.refs.map((ref) => (
									<RefPill key={ref.kind + ref.name} r={ref} />
								))}
							</span>
							<span className={cn(mono, 'w-17.5 flex-none', { 'text-on-selection': isSel, 'text-muted': !isSel })}>
								{r.commit.hash.slice(0, 8)}
							</span>
							<span className={cn(meta, 'w-27.5 overflow-hidden text-ellipsis')}>{r.commit.author_name}</span>
							<span className={cn(meta, 'w-28 text-right')}>{formatDate(r.commit.timestamp)}</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}

function RefPill({ r }: { r: RefLabel }) {
	return (
		<span
			className={cn('inline-flex items-center gap-1 rounded-[3px] border px-1.25 text-[11px] leading-4', REF[r.kind])}
		>
			{r.kind === 'Tag' ? <TagIcon aria-label="Tag" /> : null}
			{r.name}
		</span>
	);
}

export const formatDate = (ts: number) =>
	new Date(ts * 1000).toLocaleString(undefined, {
		year: '2-digit',
		month: 'numeric',
		day: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
	});
