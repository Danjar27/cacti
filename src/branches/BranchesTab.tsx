import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import * as api from '../api';
import type { Branch } from '../bindings/Branch';
import type { FileChange } from '../bindings/FileChange';
import type { Worktree } from '../bindings/Worktree';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import DiffOverlay from '../ui/DiffOverlay';
import Splitter from '../ui/Splitter';
import { column, columns, field, sectionIcon, toolbar } from '../ui/styles';
import BranchTree from './BranchTree';
import CommitDetails from './CommitDetails';
import LogTable from './LogTable';
import { defaultLogBranch } from './logBranch';
import { branchMenu, commitMenu, newBranch, newWorktree, worktreeMenu } from './menus';
import { loadPins, savePins, togglePin } from './pins';
import RebaseDialog from './RebaseDialog';

export default function BranchesTab({ version, onOpenRepo }: { version: number; onOpenRepo: (path: string) => void }) {
	const [refs, setRefs] = useState<Branch[]>([]);
	const [worktrees, setWorktrees] = useState<Worktree[]>([]);
	const [root, setRoot] = useState('');
	const [head, setHead] = useState('');
	const [selectedRef, setSelectedRef] = useState<string | null>(null);
	const [selected, setSelected] = useState<string | null>(null);
	const [jumpTo, setJumpTo] = useState<string | null>(null);
	const [filter, setFilter] = useState('');
	// undefined until refs first load; then a branch name, or null for all branches.
	const [logBranch, setLogBranch] = useState<string | null | undefined>(undefined);
	const [diffFile, setDiffFile] = useState<FileChange | null>(null);
	const [menu, setMenu] = useState<MenuState>(null);
	const [rebaseFrom, setRebaseFrom] = useState<string | null>(null);
	const [leftW, setLeftW] = useState(260);
	const [rightW, setRightW] = useState(380);
	const [pins, setPins] = useState<string[]>([]);

	useEffect(() => {
		if (root) {
			setPins(loadPins(root));
		}
	}, [root]);

	useEffect(() => {
		api
			.getRefs()
			.then(setRefs)
			.catch(() => setRefs([]));
		api
			.getWorktrees()
			.then(setWorktrees)
			.catch(() => setWorktrees([]));
		api
			.getRepoInfo()
			.then((r) => {
				setRoot(r.root);
				setHead(r.head.short_hash ?? '');
			})
			.catch(() => {});
	}, [version]);

	useEffect(() => {
		if (logBranch === undefined) {
			if (refs.length) {
				setLogBranch(defaultLogBranch(refs));
			}
		} else if (logBranch && !refs.some((r) => r.name === logBranch)) {
			setLogBranch(null); // the isolated branch was deleted or renamed
		}
	}, [refs, logBranch]);
	const branchNames = refs.filter((r) => r.kind !== 'Tag').map((r) => r.name);

	// The log only reloads when refs or HEAD move, so focus/refresh keeps your scroll position.
	const logKey = useMemo(() => `${head}|${refs.map((r) => r.kind + r.name + r.target).join(',')}`, [refs, head]);
	const current = refs.find((r) => r.is_current);
	const at = (e: React.MouseEvent) => ({ x: e.clientX, y: e.clientY });
	const pinItem = (b: Branch) => ({
		label: pins.includes(b.kind + b.name) ? 'Unpin branch' : 'Pin branch',
		onClick: () => {
			const next = togglePin(pins, b.kind + b.name);
			setPins(next);
			savePins(root, next);
		},
	});

	return (
		<div className={columns}>
			<div className={column} style={{ width: leftW }}>
				<BranchTree
					refs={refs}
					root={root}
					worktrees={worktrees}
					selected={selectedRef}
					pins={pins}
					onSelect={(b) => {
						setSelectedRef(b.kind + b.name);
						setJumpTo(null);
						queueMicrotask(() => setJumpTo(b.target));
					}}
					onActivate={(b) => setLogBranch(b.name)}
					onBranchContext={(b, e) => {
						const items = branchMenu(b, current, root, setLogBranch);
						setMenu({ ...at(e), items: b.kind === 'Tag' ? items : [pinItem(b), ...items] });
					}}
					onWorktreeContext={(w, e) => setMenu({ ...at(e), items: worktreeMenu(w, onOpenRepo) })}
					sectionAction={(s) => (
						<button
							type="button"
							className={sectionIcon}
							title={s === 'Local' ? 'New branch from HEAD' : 'New worktree'}
							aria-label={s === 'Local' ? 'New branch from HEAD' : 'New worktree'}
							onClick={() =>
								s === 'Local' ? newBranch('HEAD', current?.name ?? 'HEAD') : newWorktree(root, null, 'HEAD')
							}
						>
							<PlusIcon aria-hidden="true" />
						</button>
					)}
				/>
			</div>
			<Splitter onResize={(dx) => setLeftW((w) => Math.max(160, Math.min(600, w + dx)))} />
			<div className={cn(column, '@container min-w-90 flex-1 bg-editor')}>
				<div className={toolbar}>
					<input
						className={cn(field, 'flex-1')}
						placeholder="Text, hash or author"
						value={filter}
						onChange={(e) => setFilter(e.target.value)}
					/>
					<label
						className={cn(
							'inline-flex h-8.5 items-center gap-1 whitespace-nowrap rounded-lg border bg-control pr-1.5 pl-3 font-medium',
							{
								'border-transparent text-fg-strong': logBranch,
								'border-transparent text-muted': !logBranch,
							},
						)}
						title="Show only one branch's commits (double-click a branch to isolate it)"
					>
						Branch:
						<select
							className="max-w-55 bg-transparent outline-none"
							value={logBranch ?? ''}
							onChange={(e) => setLogBranch(e.target.value || null)}
						>
							<option value="">All</option>
							{branchNames.map((n) => (
								<option key={n} value={n}>
									{n}
								</option>
							))}
						</select>
						{logBranch && (
							<button
								type="button"
								className="flex cursor-pointer items-center px-1"
								title="Show all branches"
								aria-label="Show all branches"
								onClick={() => setLogBranch(null)}
							>
								<XIcon aria-hidden="true" />
							</button>
						)}
					</label>
				</div>
				{logBranch !== undefined && (
					<LogTable
						version={logKey}
						branch={logBranch}
						selected={selected}
						onSelect={setSelected}
						jumpTo={jumpTo}
						filter={filter}
						onContext={(r, e) => setMenu({ ...at(e), items: commitMenu(r, current, root, setRebaseFrom) })}
					/>
				)}
			</div>
			{selected && (
				<>
					<Splitter onResize={(dx) => setRightW((w) => Math.max(240, Math.min(800, w - dx)))} />
					<div className={column} style={{ width: rightW }}>
						<CommitDetails hash={selected} onOpenFile={setDiffFile} onClose={() => setSelected(null)} />
					</div>
				</>
			)}
			{diffFile && selected && (
				<DiffOverlay
					title={diffFile.old_path ? `${diffFile.old_path} → ${diffFile.path}` : diffFile.path}
					load={() => api.getFileDiff(selected, diffFile)}
					onClose={() => setDiffFile(null)}
				/>
			)}
			{rebaseFrom && (
				<RebaseDialog from={rebaseFrom} branch={current?.name ?? 'HEAD'} onClose={() => setRebaseFrom(null)} />
			)}
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</div>
	);
}
