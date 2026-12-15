import { useEffect, useState } from 'react';
import { attempt } from '../actions';
import * as api from '../api';
import type { FileDiff } from '../bindings/FileDiff';
import type { Hunk } from '../bindings/Hunk';
import type { Status } from '../bindings/Status';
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
	'+': 'bg-added-tint text-added',
	'-': 'bg-danger-tint text-danger',
};
const segment = 'h-6.5 rounded-sm px-2.5 text-sm font-medium';

function HunkList({ hunks, path, staged }: { hunks: Hunk[] | null; path: string; staged: boolean }) {
	return (
		<div className={cn(scroll, mono, 'select-text py-2')}>
			{hunks?.length === 0 && <div className={empty}>No textual changes (mode change or binary file)</div>}
			{hunks?.map((h, i) => (
				<div key={h.header + i} className="mx-3 mb-3 overflow-hidden rounded-lg border border-border">
					<div className="flex items-center justify-between bg-panel py-1.5 pr-1.5 pl-3 text-muted">
						<span>{h.header}</span>
						<button
							type="button"
							className={cn(button.small, 'font-sans')}
							onClick={() => attempt(() => api.stageHunk(path, i, staged))}
						>
							{staged ? 'Unstage hunk' : 'Stage hunk'}
						</button>
					</div>
					{h.lines.map((l, j) => (
						<div key={j} className={cn('min-h-5 whitespace-pre px-3 leading-5', LINE_CLASS[l[0]])}>
							{l || ' '}
						</div>
					))}
				</div>
			))}
		</div>
	);
}

/** Diff of a working change: hunks with stage/unstage buttons, or side-by-side. */
export default function WorkingDiff({ sel, version, status }: { sel: Sel; version: number; status: Status }) {
	const { file, side } = sel;
	const staged = side === 'staged';
	const hunkable = side === 'staged' || side === 'unstaged';
	const [mode, setMode] = useState<'hunks' | 'split'>('hunks');
	const [hunks, setHunks] = useState<Hunk[] | null>(null);
	const [diff, setDiff] = useState<FileDiff | null>(null);
	const [error, setError] = useState<string | null>(null);
	const showHunks = hunkable && mode === 'hunks';

	useEffect(() => {
		let live = true;
		setError(null);
		const fail = (e: unknown) => live && setError(String(e));
		if (showHunks) {
			api.getHunks(file.path, staged).then((h) => live && setHunks(h), fail);
		} else {
			api.getWorkingDiff(file.path, file.old_path, staged).then((d) => live && setDiff(d), fail);
		}
		return () => {
			live = false;
		};
		// status is a dependency so hunks refresh after staging
	}, [file.path, file.old_path, staged, showHunks, version, status]);

	return (
		<>
			<div className={toolbar}>
				<span
					className={cn(mono, 'min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-fg-strong')}
					title={file.path}
				>
					{file.old_path ? `${file.old_path} → ${file.path}` : file.path}
				</span>
				<span className={cn(small, 'text-muted')}>{SIDE_LABEL[side]}</span>
				<div className="flex-1" />
				{hunkable && (
					<div className="flex flex-none gap-0.5 rounded-md bg-control p-0.5">
						<button
							type="button"
							className={cn(segment, { 'bg-active text-fg-strong': mode === 'hunks', 'text-subtle': mode !== 'hunks' })}
							onClick={() => setMode('hunks')}
						>
							Hunks
						</button>
						<button
							type="button"
							className={cn(segment, { 'bg-active text-fg-strong': mode === 'split', 'text-subtle': mode !== 'split' })}
							onClick={() => setMode('split')}
						>
							Side-by-side
						</button>
					</div>
				)}
			</div>
			{showHunks && !error ? (
				<HunkList hunks={hunks} path={file.path} staged={staged} />
			) : (
				<DiffPane diff={diff} error={error} />
			)}
		</>
	);
}
