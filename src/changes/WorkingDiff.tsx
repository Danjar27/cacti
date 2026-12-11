import { useEffect, useState } from 'react';
import { attempt } from '../actions';
import * as api from '../api';
import type { FileDiff } from '../bindings/FileDiff';
import type { Hunk } from '../bindings/Hunk';
import type { Status } from '../bindings/Status';
import { DiffPane } from '../ui/DiffView';
import type { Sel, Side } from './ChangesTab';

const SIDE_LABEL: Record<Side, string> = {
	staged: 'HEAD ↔ staged',
	unstaged: 'staged ↔ working tree',
	untracked: 'new file',
	conflicted: 'conflicted',
};

const LINE_CLASS: Record<string, string> = { '+': 'hl add', '-': 'hl del' };

function HunkList({ hunks, path, staged }: { hunks: Hunk[] | null; path: string; staged: boolean }) {
	return (
		<div className="scroll hunks mono">
			{hunks?.length === 0 && <div className="empty">No textual changes (mode change or binary file)</div>}
			{hunks?.map((h, i) => (
				<div key={h.header + i} className="hunk">
					<div className="hunk-head">
						<span>{h.header}</span>
						<button type="button" className="btn" onClick={() => attempt(() => api.stageHunk(path, i, staged))}>
							{staged ? 'Unstage hunk' : 'Stage hunk'}
						</button>
					</div>
					{h.lines.map((l, j) => (
						<div key={j} className={LINE_CLASS[l[0]] ?? 'hl'}>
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
			<div className="toolbar">
				<span className="strong mono diff-title" title={file.path}>
					{file.old_path ? `${file.old_path} → ${file.path}` : file.path}
				</span>
				<span className="muted small">{SIDE_LABEL[side]}</span>
				<div className="spacer" />
				{hunkable && (
					<div className="seg">
						<button type="button" className={mode === 'hunks' ? 'on' : ''} onClick={() => setMode('hunks')}>
							Hunks
						</button>
						<button type="button" className={mode === 'split' ? 'on' : ''} onClick={() => setMode('split')}>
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
