import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, PlusIcon, XIcon } from '@phosphor-icons/react';
import { useCallback, useEffect, useState } from 'react';
import { act, attempt } from '../actions';
import * as api from '../api';
import type { Commit } from '../bindings/Commit';
import type { FileChange } from '../bindings/FileChange';
import type { Status } from '../bindings/Status';
import ContextMenu, { type MenuItem, type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import { ask, confirmDanger } from '../ui/Dialog';
import FileIcon from '../ui/FileIcon';
import Splitter from '../ui/Splitter';
import {
	button,
	column,
	columns,
	count,
	empty,
	fileStatus,
	list,
	row as rowClass,
	sectionAction,
	sectionHeader,
	sectionIcon,
	small,
	toolbar,
} from '../ui/styles';
import { toast } from '../ui/Toast';
import CommitPanel from './CommitPanel';
import { type ChangelistData, DEFAULT_LIST, groupChanges, moveToList, normalize } from './changelists';
import WorkingDiff from './WorkingDiff';

export type Side = 'staged' | 'unstaged' | 'untracked' | 'conflicted';
export type Sel = { file: FileChange; side: Side };
const EMPTY: Status = { staged: [], unstaged: [], untracked: [], conflicted: [] };
const POLL_MS = 3000;
const subsection = 'px-2 pt-1.5 pb-0.5 text-xs font-medium text-dim';

export default function ChangesTab({ version }: { version: number }) {
	const [status, setStatus] = useState<Status>(EMPTY);
	const [lists, setLists] = useState<ChangelistData>({ lists: [] });
	const [unpushed, setUnpushed] = useState<Commit[]>([]);
	const [sel, setSel] = useState<Sel | null>(null);
	const [menu, setMenu] = useState<MenuState>(null);
	const [branch, setBranch] = useState<string | null>(null);
	const [leftW, setLeftW] = useState(320);
	const [rightW, setRightW] = useState(340);

	const load = useCallback(() => {
		api
			.getStatus()
			.then(setStatus)
			.catch(() => setStatus(EMPTY));
		api
			.getUnpushed()
			.then(setUnpushed)
			.catch(() => setUnpushed([]));
	}, []);

	useEffect(() => {
		load();
		api
			.getChangelists()
			.then((d) => setLists(normalize(d)))
			.catch(() => {});
		api
			.getHead()
			.then((h) => setBranch(h.branch))
			.catch(() => {});
		const t = setInterval(
			() =>
				document.hasFocus() &&
				api
					.getStatus()
					.then(setStatus)
					.catch(() => {}),
			POLL_MS,
		);
		return () => clearInterval(t);
	}, [version, load]);

	// Keep the selection pointing at a file that still exists, preferring the same path.
	useEffect(() => {
		if (!sel) {
			return;
		}
		const sides: Side[] = [sel.side, 'unstaged', 'staged', 'untracked', 'conflicted'];
		for (const side of sides) {
			const f = status[side].find((x) => x.path === sel.file.path);
			if (f) {
				if (side !== sel.side || f.status !== sel.file.status) {
					setSel({ file: f, side });
				}
				return;
			}
		}
		setSel(null);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [status]);

	const saveLists = (d: ChangelistData) => {
		setLists(d);
		api.setChangelists(d).catch((e) => toast(String(e), 'error'));
	};

	const toggle = (f: FileChange, side: Side) =>
		attempt(() => (side === 'staged' ? api.unstage([f.path]) : api.stage([f.path])));

	const rollback = async (files: FileChange[]) => {
		if (!files.length) {
			return;
		}
		const names = files.length === 1 ? files[0].path : `${files.length} files`;
		if (
			!(await confirmDanger(
				'Rollback changes',
				`Discard all changes to ${names}? Untracked files are deleted. This can't be undone.`,
				'Rollback',
			))
		) {
			return;
		}
		await attempt(() => api.discard(files), 'Changes rolled back');
	};

	const stash = async () => {
		const r = await ask({
			title: 'Stash changes',
			input: { label: 'Message (optional)', optional: true },
			checkbox: { label: 'Include unversioned files', value: false },
			ok: 'Stash',
		});
		if (r) {
			await act({ type: 'StashPush', message: r.value, include_untracked: r.checked }, 'Changes stashed');
		}
	};

	const fileMenu = (f: FileChange, side: Side): MenuItem[] => {
		const items: MenuItem[] = [];
		if (side === 'conflicted') {
			items.push({ label: 'Mark as resolved (stage)', onClick: () => attempt(() => api.stage([f.path])) });
		} else {
			items.push({ label: side === 'staged' ? 'Unstage' : 'Stage', onClick: () => toggle(f, side) });
		}
		items.push({ label: 'Rollback…', onClick: () => rollback([f]) });
		if (side === 'staged' || side === 'unstaged') {
			items.push('sep');
			for (const name of [DEFAULT_LIST, ...lists.lists.map((l) => l.name)]) {
				items.push({ label: `Move to “${name}”`, onClick: () => saveLists(moveToList(lists, [f.path], name)) });
			}
			items.push({
				label: 'Move to new changelist…',
				onClick: async () => {
					const r = await ask({ title: 'New changelist', input: { label: 'Name' }, ok: 'Create' });
					if (r) {
						saveLists(moveToList(lists, [f.path], r.value));
					}
				},
			});
		}
		items.push('sep', { label: 'Copy path', onClick: () => navigator.clipboard.writeText(f.path) });
		return items;
	};

	const groups = groupChanges(status, lists);

	const row = (f: FileChange, side: Side, indent = 8) => {
		const isSel = sel?.file.path === f.path && sel.side === side;
		return (
			<div
				key={side + f.path}
				className={cn(rowClass, { 'bg-selection text-fg-strong': isSel, 'hover:bg-row-hover': !isSel })}
				style={{ paddingLeft: indent }}
				onClick={() => setSel({ file: f, side })}
				onContextMenu={(e) => {
					e.preventDefault();
					setSel({ file: f, side });
					setMenu({ x: e.clientX, y: e.clientY, items: fileMenu(f, side) });
				}}
				title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
			>
				{side !== 'conflicted' && (
					<input
						type="checkbox"
						checked={side === 'staged'}
						onChange={() => toggle(f, side)}
						onClick={(e) => e.stopPropagation()}
						title={side === 'staged' ? 'Unstage' : 'Stage'}
					/>
				)}
				<FileIcon path={f.path} />
				<span className={fileStatus[f.status]}>{f.path.split('/').pop()}</span>
				<span className={cn(small, 'overflow-hidden text-ellipsis text-muted')}>
					{f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : ''}
				</span>
			</div>
		);
	};

	const total = status.staged.length + status.unstaged.length + status.untracked.length + status.conflicted.length;

	return (
		<div className={columns}>
			<div className={column} style={{ width: leftW }}>
				<div className={toolbar}>
					<button type="button" className={button.icon} title="Refresh" aria-label="Refresh" onClick={load}>
						<ArrowClockwiseIcon size={16} aria-hidden="true" />
					</button>
					<button
						type="button"
						className={button.small}
						disabled={total === 0}
						onClick={() => rollback([...status.staged, ...status.unstaged, ...status.untracked])}
						title="Discard every change"
					>
						<ArrowCounterClockwiseIcon aria-hidden="true" /> Rollback all
					</button>
					<button
						type="button"
						className={button.small}
						disabled={status.staged.length + status.unstaged.length + status.untracked.length === 0}
						onClick={stash}
					>
						Stash…
					</button>
					<div className="flex-1" />
					<button
						type="button"
						className={button.icon}
						title="New changelist"
						aria-label="New changelist"
						onClick={async () => {
							const r = await ask({ title: 'New changelist', input: { label: 'Name' }, ok: 'Create' });
							if (r && !lists.lists.some((l) => l.name === r.value) && r.value !== DEFAULT_LIST) {
								saveLists({ lists: [...lists.lists, { name: r.value, paths: [] }] });
							}
						}}
					>
						<PlusIcon size={16} aria-hidden="true" />
					</button>
				</div>
				<div className={list}>
					{total === 0 && <div className={empty}>No local changes</div>}
					{status.conflicted.length > 0 && (
						<>
							<div className={cn(sectionHeader, 'text-danger')}>
								Conflicts <span className={cn(count, 'bg-danger-tint text-danger')}>{status.conflicted.length}</span>
							</div>
							{status.conflicted.map((f) => row(f, 'conflicted'))}
						</>
					)}
					{groups.map((g) => {
						const n = g.staged.length + g.unstaged.length;
						if (n === 0 && g.name === DEFAULT_LIST && lists.lists.length === 0) {
							return null;
						}
						const custom = g.name !== DEFAULT_LIST;
						return (
							<div key={g.name}>
								<div className={sectionHeader}>
									{g.name} <span className={count}>{n}</span>
									<span className="flex-1" />
									{n > 0 && (
										<button
											type="button"
											className={sectionAction}
											title="Stage all in this list"
											onClick={() => attempt(() => api.stage(g.unstaged.map((f) => f.path)))}
										>
											stage all
										</button>
									)}
									{custom && n === 0 && (
										<button
											type="button"
											className={sectionIcon}
											title="Delete changelist"
											aria-label="Delete changelist"
											onClick={() => saveLists({ lists: lists.lists.filter((l) => l.name !== g.name) })}
										>
											<XIcon aria-hidden="true" />
										</button>
									)}
								</div>
								{g.staged.length > 0 && <div className={subsection}>Staged</div>}
								{g.staged.map((f) => row(f, 'staged', 12))}
								{g.unstaged.length > 0 && <div className={subsection}>Unstaged</div>}
								{g.unstaged.map((f) => row(f, 'unstaged', 12))}
							</div>
						);
					})}
					{status.untracked.length > 0 && (
						<>
							<div className={sectionHeader}>
								Unversioned files <span className={count}>{status.untracked.length}</span>
								<span className="flex-1" />
								<button
									type="button"
									className={sectionAction}
									onClick={() => attempt(() => api.stage(status.untracked.map((f) => f.path)))}
								>
									add all
								</button>
							</div>
							{status.untracked.map((f) => row(f, 'untracked'))}
						</>
					)}
				</div>
			</div>
			<Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
			<div className={cn(column, 'min-w-80 flex-1 bg-editor')}>
				{sel ? (
					<WorkingDiff sel={sel} version={version} status={status} />
				) : (
					<div className={empty}>Select a file to see its changes</div>
				)}
			</div>
			<Splitter onResize={(dx) => setRightW((w) => Math.max(260, Math.min(700, w - dx)))} />
			<CommitPanel width={rightW} staged={status.staged.length} unpushed={unpushed} branch={branch} />
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</div>
	);
}
