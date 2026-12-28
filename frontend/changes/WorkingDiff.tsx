import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { attempt } from '../actions';
import * as api from '../api';
import type { FileDiff } from '../bindings/FileDiff';
import type { Hunk } from '../bindings/Hunk';
import type { Status } from '../bindings/Status';
import { hunkRows } from '../selection/rows';
import { useLines } from '../selection/Selection';
import { cn } from '../ui/cn';
import { DiffPane } from '../ui/DiffView';
import { button, empty, mono, scroll, small, toolbar } from '../ui/styles';
import type { Sel, Side } from './ChangesTab';

const SIDE_LABEL: Record<Side, string> = {
	staged: 'HEAD ↔ staged',
	unstaged: 'staged ↔ working tree',
	untracked: 'new file',
	conflicted: 'conflicted',
};

const LINE_CLASS: Record<string, string> = {
	'+': 'bg-added-container text-added',
	'-': 'bg-error-container text-error',
};
const segment = 'h-6 rounded-sm px-2 text-body font-medium';

function HunkList({
	hunks,
	path,
	staged,
	comparison,
	oldPath,
}: {
	hunks: Hunk[];
	path: string;
	staged: boolean;
	comparison: string;
	oldPath: string | null;
}) {
	const { host, model, range, controls, clear } = useLines({ path, comparison, oldPath });
	const sections = useMemo(() => {
		let first = 0;
		return hunks.map((h) => {
			const rows = hunkRows(h);
			const section = { first, last: first + rows.length - 1, rows };
			first += rows.length;
			return section;
		});
	}, [hunks]);
	useLayoutEffect(() => {
		clear.current();
		const find = (index: number) => sections.find((s) => s.first <= index && index <= s.last);
		model.current = {
			section: (index) => find(index) ?? { first: 0, last: -1 },
			read: ({ first, last }) => {
				const s = find(first);
				return s ? s.rows.slice(first - s.first, last - s.first + 1) : [];
			},
		};
		return () => {
			model.current = null;
		};
	}, [sections, model, clear]);
	return (
		<>
			{controls}
			<section ref={host} aria-label="Hunk line selection" className={cn(scroll, mono, 'line-view select-text py-2')}>
				{hunks.length === 0 && <div className={empty}>No textual changes (mode change or binary file)</div>}
				{hunks.map((h, i) => {
					let index = sections[i].first;
					return (
						<div key={h.header} className="mx-4 mb-4 overflow-hidden rounded-md border border-outline-variant">
							<div className="flex items-center justify-between bg-neutral-container py-2 pr-2 pl-4 text-on-neutral-variant">
								<span className="truncate">{h.header}</span>
								<button
									type="button"
									className={cn(button.small, 'font-sans')}
									onClick={() => attempt(() => api.stageHunk(path, i, staged))}
								>
									{staged ? 'Unstage hunk' : 'Stage hunk'}
								</button>
							</div>
							<div className="overflow-x-auto">
								<div className="min-w-full w-max">
									{h.lines.map((l) => {
										if (!/^[+ -]/.test(l)) {
											return (
												<div key={`marker-${index}`} className="px-4 text-on-neutral-variant">
													{l}
												</div>
											);
										}
										const n = index++;
										const row = sections[i].rows[n - sections[i].first];
										const picked = !!range && n >= range.first && n <= range.last;
										return (
											<div
												key={n}
												className={cn('flex min-h-5 whitespace-pre pr-4 leading-5', LINE_CLASS[l[0]], {
													'line-picked': picked,
												})}
											>
												<span
													data-row={n}
													title="Select line · Shift-click to extend · Right-click to copy"
													className={cn('mr-2 min-w-12 select-none px-2 text-right text-on-neutral-variant', {
														picked,
													})}
												>
													{row.current ?? row.old}
												</span>
												<span>{l}</span>
											</div>
										);
									})}
								</div>
							</div>
						</div>
					);
				})}
			</section>
		</>
	);
}

/** Diff of a working change: hunks with stage/unstage buttons, or side-by-side. */
export default function WorkingDiff({ sel, version, status }: { sel: Sel; version: number; status: Status }) {
	const { file, side } = sel;

	const comparison = {
		staged: 'HEAD → index',
		unstaged: 'index → working tree',
		untracked: 'new file (working tree)',
		conflicted: 'conflicted (index → working tree)',
	}[side];
	const staged = side === 'staged';
	const hunkable = side === 'staged' || side === 'unstaged';
	const [mode, setMode] = useState<'hunks' | 'split'>('hunks');
	const [hunks, setHunks] = useState<Hunk[] | null>(null);
	const [diff, setDiff] = useState<FileDiff | null>(null);
	const [error, setError] = useState<string | null>(null);
	const showHunks = hunkable && mode === 'hunks';

	// biome-ignore lint/correctness/useExhaustiveDependencies: invalidate both cached views before painting a new request.
	useLayoutEffect(() => {
		setHunks(null);
		setDiff(null);
		setError(null);
	}, [file.path, file.old_path, side, showHunks, version]);
	useEffect(() => {
		let live = true;
		setError(null);
		const fail = (e: unknown) => live && setError(String(e));
		if (showHunks) {
			api
				.getHunks(file.path, staged)
				.then((h) => live && setHunks((prev) => (JSON.stringify(prev) === JSON.stringify(h) ? prev : h)), fail);
		} else {
			api.getWorkingDiff(file.path, file.old_path, staged).then((d) => live && setDiff(d), fail);
		}
		return () => {
			live = false;
		};
		// status is a dependency so hunks refresh after staging
	}, [file.path, file.old_path, side, staged, showHunks, version, status]);

	return (
		<>
			<div className={toolbar}>
				<span
					className={cn(mono, 'min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-on-neutral')}
					title={file.path}
				>
					{file.old_path ? `${file.old_path} → ${file.path}` : file.path}
				</span>
				<span className={cn(small, 'text-on-neutral-variant')}>{SIDE_LABEL[side]}</span>
				<div className="flex-1" />
				{hunkable && (
					<div className="flex flex-none gap-1 rounded-md bg-neutral-container-high p-1">
						<button
							type="button"
							className={cn(segment, {
								'bg-on-neutral/10 text-on-neutral': mode === 'hunks',
								'text-on-neutral-variant': mode !== 'hunks',
							})}
							onClick={() => setMode('hunks')}
						>
							Hunks
						</button>
						<button
							type="button"
							className={cn(segment, {
								'bg-on-neutral/10 text-on-neutral': mode === 'split',
								'text-on-neutral-variant': mode !== 'split',
							})}
							onClick={() => setMode('split')}
						>
							Side-by-side
						</button>
					</div>
				)}
			</div>
			{showHunks && !error ? (
				hunks && (
					<HunkList comparison={comparison} oldPath={file.old_path} hunks={hunks} path={file.path} staged={staged} />
				)
			) : (
				<DiffPane comparison={comparison} oldPath={file.old_path} diff={diff} error={error} />
			)}
		</>
	);
}
