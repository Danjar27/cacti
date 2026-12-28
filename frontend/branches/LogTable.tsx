import { GitBranchIcon, TagIcon } from '@phosphor-icons/react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api';
import type { LogRow } from '../bindings/LogRow';
import type { RefLabel } from '../bindings/RefLabel';
import { cn } from '../ui/cn';
import { empty, errorText, mono, scroll } from '../ui/styles';
import type { Shown } from './columns';
import GraphCell from './GraphCell';
import { LANE_WIDTH, ROW_HEIGHT } from './graphPaths';
import { visibleRefs } from './visibleRefs';

const PAGE = 500;
const MAX_GRAPH_LANES = 12;
const REF: Record<RefLabel['kind'], string> = {
	LocalBranch: 'text-branch',
	RemoteBranch: 'text-on-neutral-variant',
	Tag: 'text-tag',
	Head: 'text-on-neutral',
};

type Props = {
	/** Changes whenever the log must reload. */
	version: string;
	/** Show only this branch's history; null for all branches. */
	branch: string | null;
	selected: string | null;
	onSelect: (hash: string) => void;
	jumpTo: string | null;
	/** The tip commit of the branch picked in the tree, lightly marked. */
	tip: string | null;
	/** The commit a context menu is open on: highlighted like the selection, without opening its details. */
	context: string | null;
	onContext?: (row: LogRow, e: React.MouseEvent) => void;
	filter: string;
	/** Show only this author's commits; empty for everyone. */
	author: string;
	/** Reports the authors found in the loaded commits. */
	onAuthors: (names: string[]) => void;
	/** Which columns to show. */
	columns: Shown;
	/** Filter menus that replace the Branches and Author titles. */
	filters: { branches: React.ReactNode; author: React.ReactNode };
	/** The text of a branch or tag label. */
	label: (r: RefLabel) => string;
};

/** The commit history with its graph, loaded in pages and filtered by text or author. */
export default function LogTable({
	version,
	branch,
	selected,
	onSelect,
	jumpTo,
	tip,
	context,
	onContext,
	filter,
	author,
	onAuthors,
	columns,
	filters,
	label,
}: Props) {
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
	const filtering = Boolean(q || author);
	const visible = useMemo(
		() =>
			filtering
				? rows.filter(
						(r) =>
							(!author || r.commit.author_name === author) &&
							(!q ||
								r.commit.subject.toLowerCase().includes(q) ||
								r.commit.hash.startsWith(q) ||
								r.commit.author_name.toLowerCase().includes(q)),
					)
				: rows,
		[rows, q, author, filtering],
	);

	useEffect(() => {
		onAuthors([...new Set(rows.map((r) => r.commit.author_name))].sort());
	}, [rows, onAuthors]);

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
	// A reload empties the rows for a moment; the columns keep their last widths meanwhile, so nothing jumps.
	const lastWidths = useRef<Widths>({ branches: 56, tags: 40, author: 48 });
	const measured = useMemo(() => (rows.length ? columnWidths(rows, label) : null), [rows, label]);
	const widths = measured ?? lastWidths.current;
	lastWidths.current = widths;
	const lastGraph = useRef(0);
	const laneWidth = items.length ? Math.min(lanes + 1, MAX_GRAPH_LANES) * LANE_WIDTH + 6 : lastGraph.current;
	lastGraph.current = laneWidth;
	const graphWidth = filtering || !columns.graph ? 0 : laneWidth;

	useEffect(() => {
		const last = items[items.length - 1];
		if (!filtering && last && last.index > rows.length - 100 && !done) {
			loadMore(rows);
		}
	}, [items, rows, done, loadMore, filtering]);

	// Scroll to a commit (branch click, file history) without selecting it, paging in rows until it appears.
	const jumped = useRef<string | null>(null);
	useEffect(() => {
		if (!jumpTo || jumped.current === jumpTo) {
			jumped.current = jumpTo;
			return;
		}
		const idx = visible.findIndex((r) => r.commit.hash === jumpTo);
		if (idx >= 0) {
			jumped.current = jumpTo;
			virt.scrollToIndex(idx, { align: 'center' });
		} else if (!done && !filtering) {
			loadMore(rows);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [jumpTo, visible, done, loadMore]);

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
		<>
			<Header columns={columns} graphWidth={graphWidth} widths={widths} filters={filters} />
			<div className={cn(scroll, 'mx-2 mb-2 outline-none')} ref={scroller} tabIndex={0} onKeyDown={onKey}>
				<div style={{ height: virt.getTotalSize(), position: 'relative' }}>
					{items.map((it) => {
						const r = visible[it.index];
						const prev = filtering ? undefined : visible[it.index - 1]?.graph;
						const isSel = r.commit.hash === selected || r.commit.hash === context;
						const meta = cn('flex-none', { 'text-on-neutral': isSel, 'text-on-neutral-variant': !isSel });
						return (
							<div
								key={r.commit.hash}
								className={cn('absolute inset-x-0 flex h-8 items-center gap-2 whitespace-nowrap rounded-sm px-2', {
									'bg-primary-container text-on-neutral': isSel,
									'bg-primary-container/40': !isSel && r.commit.hash === tip,
									'hover:bg-on-neutral/5': !isSel,
								})}
								style={{ transform: `translateY(${it.start}px)` }}
								onClick={() => onSelect(r.commit.hash)}
								onContextMenu={(e) => {
									e.preventDefault();
									onContext?.(r, e);
								}}
							>
								{graphWidth > 0 && <GraphCell row={r.graph} prev={prev} width={graphWidth} head={r.commit.is_head} />}
								<span className="min-w-32 flex-1 truncate">
									<span className={cn({ 'text-on-neutral': r.commit.is_head })}>{r.commit.subject}</span>
								</span>
								{(['branches', 'tags'] as const).map(
									(k) =>
										columns[k] && (
											<span
												key={k}
												className="flex min-w-0 flex-none gap-2 overflow-hidden"
												style={{ width: widths[k] }}
											>
												{visibleRefs(r.commit.refs)
													.filter((ref) => (ref.kind === 'Tag') === (k === 'tags'))
													.map((ref) => (
														<RefTag key={ref.kind + ref.name} r={ref} text={label(ref)} />
													))}
											</span>
										),
								)}
								{columns.hash && (
									<span className={cn(meta, mono, 'hidden w-16 @2xl:block')}>{r.commit.hash.slice(0, 8)}</span>
								)}
								{columns.author && (
									<span className={cn(meta, 'hidden truncate @xl:block')} style={{ width: widths.author }}>
										{r.commit.author_name}
									</span>
								)}
								{columns.date && (
									<span className={cn(meta, 'hidden w-28 text-right text-body @md:block')}>
										{formatDate(r.commit.timestamp)}
									</span>
								)}
							</div>
						);
					})}
				</div>
			</div>
		</>
	);
}

type Widths = Record<'branches' | 'tags' | 'author', number>;

// ponytail: widths are estimated from character counts, not measured; measure text if fonts change.
const CHAR = 6.6;
const REF_CHROME = 22; // icon plus gap
const fit = (px: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, px)));

/** Each column is as wide as its longest content among the loaded commits, within a range. */
function columnWidths(rows: LogRow[], label: (r: RefLabel) => string): Widths {
	let branches = 0;
	let tags = 0;
	let author = 0;
	for (const { commit } of rows) {
		const sum = { branches: 0, tags: 0 };
		for (const ref of visibleRefs(commit.refs)) {
			sum[ref.kind === 'Tag' ? 'tags' : 'branches'] += label(ref).length * CHAR + REF_CHROME;
		}
		branches = Math.max(branches, sum.branches);
		tags = Math.max(tags, sum.tags);
		author = Math.max(author, commit.author_name.length * 7);
	}
	return { branches: fit(branches, 56, 200), tags: fit(tags, 40, 160), author: fit(author, 48, 160) };
}

/** Titles for the columns; widths match the rows below. */
function Header({
	columns,
	graphWidth,
	widths,
	filters,
}: {
	columns: Shown;
	graphWidth: number;
	widths: Widths;
	filters: Props['filters'];
}) {
	return (
		<div className="mx-2 flex flex-none items-center gap-2 whitespace-nowrap px-2 pb-1 font-medium text-on-neutral-variant text-caption">
			{graphWidth > 0 && <span className="flex-none" style={{ width: graphWidth }} />}
			<span className="min-w-32 flex-1">Commit</span>
			{columns.branches && (
				<span className="flex-none" style={{ width: widths.branches }}>
					{filters.branches}
				</span>
			)}
			{columns.tags && (
				<span className="flex-none" style={{ width: widths.tags }}>
					Tags
				</span>
			)}
			{columns.hash && <span className="hidden w-16 flex-none @2xl:block">Hash</span>}
			{columns.author && (
				<span className="hidden flex-none @xl:block" style={{ width: widths.author }}>
					{filters.author}
				</span>
			)}
			{columns.date && <span className="hidden w-28 flex-none text-right @md:block">Date</span>}
		</div>
	);
}

function RefTag({ r, text }: { r: RefLabel; text: string }) {
	const Icon = r.kind === 'Tag' ? TagIcon : GitBranchIcon;
	return (
		<span
			className={cn('inline-flex h-5 items-center gap-1 text-caption font-medium', REF[r.kind], {
				'flex-none': r.kind === 'Tag',
				'min-w-0': r.kind !== 'Tag',
			})}
			title={r.name}
		>
			<Icon className="flex-none" aria-label={r.kind === 'Tag' ? 'Tag' : 'Branch'} />
			<span className="truncate">{text}</span>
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
