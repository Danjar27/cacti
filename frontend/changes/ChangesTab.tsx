import { ArrowCounterClockwiseIcon, PlusIcon, XIcon } from '@phosphor-icons/react';
import { useCallback, useEffect, useState } from 'react';
import { act, attempt } from '../actions';
import * as api from '../api';
import type { FileChange } from '../bindings/FileChange';
import type { Status } from '../bindings/Status';
import Checkbox from '../ui/Checkbox';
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
	sectionHeader,
	sectionIcon,
	small,
	toolbar,
} from '../ui/styles';
import { toast } from '../ui/Toast';
import CommitPanel from './CommitPanel';
import { type ChangelistData, DEFAULT_LIST, groupChanges, moveToList, normalize } from './changelists';
import { useChangelistDrag } from './useChangelistDrag';
import { useCommitSelection } from './useCommitSelection';
import WorkingDiff from './WorkingDiff';

export type Side = 'staged' | 'unstaged' | 'untracked' | 'conflicted';
export type Sel = { file: FileChange; side: Side };
const EMPTY: Status = { staged: [], unstaged: [], untracked: [], conflicted: [] };
const POLL_MS = 3000;

/** The Changes view: changed files grouped into changelists, their diff, and the commit panel. */
export default function ChangesTab({ version }: { version: number }) {
	const [status, setStatus] = useState<Status>(EMPTY);
	const [lists, setLists] = useState<ChangelistData>({ lists: [] });
	const [sel, setSel] = useState<Sel | null>(null);
	const [menu, setMenu] = useState<MenuState>(null);
	const [branch, setBranch] = useState<string | null>(null);
	const [leftW, setLeftW] = useState(360);

	const load = useCallback(() => {
		api
			.getStatus()
			.then(setStatus)
			.catch(() => setStatus(EMPTY));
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

	const { checked, check, prepareCommit } = useCommitSelection(status);

	const saveLists = (d: ChangelistData) => {
		setLists(d);
		api.setChangelists(d).catch((e) => toast(String(e), 'error'));
	};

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
			ok: 'Stash',
		});
		if (r) {
			const untracked = new Set(status.untracked.map((f) => f.path));
			await act(
				{
					type: 'StashPush',
					message: r.value,
					include_untracked: [...checked].some((p) => untracked.has(p)),
					paths: [...checked],
				},
				'Changes stashed',
			);
		}
	};

	const fileMenu = (f: FileChange, side: Side): MenuItem[] => {
		const items: MenuItem[] = [];
		if (side === 'conflicted') {
			items.push({ label: 'Mark as resolved (stage)', onClick: () => attempt(() => api.stage([f.path])) });
		}
		items.push({ label: 'Rollback…', onClick: () => rollback([f]) });
		if (side !== 'conflicted') {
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
	// One entry per checked path, whichever side it differs on.
	const checkedFiles = [...status.untracked, ...status.unstaged, ...status.staged].filter(
		(f, i, all) => checked.has(f.path) && all.findIndex((x) => x.path === f.path) === i,
	);
	// An unversioned file dropped on a list is added first, so it joins that list as a tracked change.
	const drag = useChangelistDrag(async (s, name) => {
		if (s.side === 'conflicted') {
			return;
		}
		if (s.side === 'untracked') {
			await attempt(() => api.stage([s.file.path]));
		}
		saveLists(moveToList(lists, [s.file.path], name));
	});

	const row = (f: FileChange, side: Side, indent = 8) => {
		const isSel = sel?.file.path === f.path && sel.side === side;
		return (
			<div
				key={side + f.path}
				className={cn(rowClass, { 'bg-primary-container text-on-neutral': isSel, 'hover:bg-on-neutral/5': !isSel })}
				style={{ paddingLeft: indent }}
				onClick={() => setSel({ file: f, side })}
				onContextMenu={(e) => {
					e.preventDefault();
					setSel({ file: f, side });
					setMenu({ x: e.clientX, y: e.clientY, items: fileMenu(f, side) });
				}}
				title={f.old_path ? `${f.old_path} → ${f.path}` : f.path}
				{...(side !== 'conflicted' && drag.source({ file: f, side }))}
			>
				{side !== 'conflicted' && (
					<Checkbox
						checked={checked.has(f.path)}
						onChange={(e) => check([f.path], e.target.checked)}
						onClick={(e) => e.stopPropagation()}
						title="Include in commit"
					/>
				)}
				<FileIcon path={f.path} />
				<span className={fileStatus[f.status]}>{f.path.split('/').pop()}</span>
				<span className={cn(small, 'overflow-hidden text-ellipsis text-on-neutral-variant')}>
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
					<button
						type="button"
						className={button.small}
						disabled={checked.size === 0}
						onClick={() => rollback(checkedFiles)}
						title="Discard the changes to the checked files"
					>
						<ArrowCounterClockwiseIcon aria-hidden="true" /> Rollback
					</button>
					<button
						type="button"
						className={button.small}
						disabled={checked.size === 0}
						onClick={stash}
						title="Stash the checked files"
					>
						Stash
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
				<div className={cn(list, 'min-h-24')}>
					{total === 0 && <div className={empty}>No local changes</div>}
					{status.conflicted.length > 0 && (
						<>
							<div className={cn(sectionHeader, 'text-error')}>
								Conflicts <span className={cn(count, 'bg-error-container text-error')}>{status.conflicted.length}</span>
							</div>
							{status.conflicted.map((f) => row(f, 'conflicted'))}
						</>
					)}
					{groups.map((g) => {
						const paths = g.entries.map((e) => e.file.path);
						if (paths.length === 0 && g.name === DEFAULT_LIST && lists.lists.length === 0) {
							return null;
						}
						const custom = g.name !== DEFAULT_LIST;
						return (
							<div key={g.name} className={cn({ 'bg-on-neutral/5': drag.over === g.name })} {...drag.target(g.name)}>
								<GroupHeader
									title={g.name}
									paths={paths}
									checked={checked}
									onCheck={check}
									action={
										custom &&
										paths.length === 0 && (
											<button
												type="button"
												className={sectionIcon}
												title="Delete changelist"
												aria-label="Delete changelist"
												onClick={() => saveLists({ lists: lists.lists.filter((l) => l.name !== g.name) })}
											>
												<XIcon aria-hidden="true" />
											</button>
										)
									}
								/>
								{g.entries.map((e) => row(e.file, e.side, 12))}
							</div>
						);
					})}
					{status.untracked.length > 0 && (
						<>
							<GroupHeader
								title="Unversioned files"
								paths={status.untracked.map((f) => f.path)}
								checked={checked}
								onCheck={check}
							/>
							{status.untracked.map((f) => row(f, 'untracked', 12))}
						</>
					)}
				</div>
				<CommitPanel selected={checked.size} prepare={prepareCommit} branch={branch} />
			</div>
			<Splitter onResize={(dx) => setLeftW((w) => Math.max(260, Math.min(700, w + dx)))} />
			<div className={cn(column, 'min-w-80 flex-1 bg-neutral-container')}>
				{sel ? (
					<WorkingDiff sel={sel} version={version} status={status} />
				) : (
					<div className={empty}>Select a file to see its changes</div>
				)}
			</div>
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</div>
	);
}

function GroupHeader(p: {
	title: string;
	paths: string[];
	checked: Set<string>;
	onCheck: (paths: string[], on: boolean) => void;
	action?: React.ReactNode;
}) {
	const on = p.paths.filter((x) => p.checked.has(x)).length;
	return (
		<div className={sectionHeader}>
			<Checkbox
				checked={on > 0 && on === p.paths.length}
				indeterminate={on > 0 && on < p.paths.length}
				disabled={p.paths.length === 0}
				onChange={(e) => p.onCheck(p.paths, e.target.checked)}
				title="Include all in commit"
			/>
			{p.title} <span className={count}>{p.paths.length}</span>
			<span className="flex-1" />
			{p.action}
		</div>
	);
}
