import { PlusIcon } from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import * as api from '../api';
import type { Branch } from '../bindings/Branch';
import type { FileChange } from '../bindings/FileChange';
import type { Worktree } from '../bindings/Worktree';
import type { WorktreeOf } from '../bindings/WorktreeOf';
import Button from '../ui/Button';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import DiffOverlay from '../ui/DiffOverlay';
import { Pane, PaneBar } from '../ui/Pane';
import SearchField from '../ui/SearchField';
import Select from '../ui/Select';
import Splitter from '../ui/Splitter';
import { columns } from '../ui/styles';
import Track from '../ui/Track';
import { useOnChange } from '../useOnChange';
import BranchTree from './BranchTree';
import { bulkMenu } from './bulk';
import ColumnsMenu from './ColumnsMenu';
import CommitDetails from './CommitDetails';
import { type Column, loadColumns, type Shown, saveColumns } from './columns';
import LogTable from './LogTable';
import { branchMenu, commitMenu, newWorktree, worktreeMenu } from './menus';
import { pick } from './pick';
import { loadPins, savePins, togglePin } from './pins';
import RebaseDialog from './RebaseDialog';
import { type Sync, syncItems } from './SyncActions';
import { shortNames } from './shortNames';

type Props = {
	version: number;
	onOpenWorktree: (path: string, link: WorktreeOf | null) => void;
	syncing: boolean;
	onSync: Sync;
	/** The one branch the log is limited to; null shows all. */
	logBranch: string | null;
	setLogBranch: React.Dispatch<React.SetStateAction<string | null>>;
	/** A commit to select and scroll to, e.g. from the file history. */
	reveal: string | null;
	onRevealed: () => void;
};

/** The Branches view: the branch tree, the commit log with its filters, and the details of the selected commit. */
export default function BranchesTab({
	version,
	onOpenWorktree,
	syncing,
	onSync,
	logBranch,
	setLogBranch,
	reveal,
	onRevealed,
}: Props) {
	const [refs, setRefs] = useState<Branch[]>([]);
	const [worktrees, setWorktrees] = useState<Worktree[]>([]);
	const [root, setRoot] = useState('');
	const [head, setHead] = useState('');
	const [selectedRef, setSelectedRef] = useState<string | null>(null);
	// Branches picked together with ⌘-click, for updating or deleting them in one go.
	const [marked, setMarked] = useState<string[]>([]);
	const [selected, setSelected] = useState<string | null>(null);
	const [jumpTo, setJumpTo] = useState<string | null>(null);
	useEffect(() => {
		if (reveal) {
			setLogBranch(null); // all branches, so the commit is in the log
			setSelected(reveal);
			setJumpTo(reveal);
			onRevealed();
		}
	}, [reveal, onRevealed, setLogBranch]);
	const [filter, setFilter] = useState('');
	const [author, setAuthor] = useState('');
	const [authors, setAuthors] = useState<string[]>([]);
	// The one branch the log is limited to; null shows all.
	const [diffFile, setDiffFile] = useState<FileChange | null>(null);
	const [menu, setMenu] = useState<MenuState>(null);
	const [context, setContext] = useState<string | null>(null);
	const [rebaseFrom, setRebaseFrom] = useState<string | null>(null);
	const [leftW, setLeftW] = useState(260);
	const [rightW, setRightW] = useState(380);
	const [pins, setPins] = useState<string[]>([]);
	const [shown, setShown] = useState<Shown>(() => loadColumns(''));

	useEffect(() => {
		if (root) {
			setPins(loadPins(root));
			setShown(loadColumns(root));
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
		if (logBranch && refs.length > 0 && !refs.some((r) => r.name === logBranch)) {
			setLogBranch(null); // the isolated branch was deleted or renamed
		}
	}, [refs, logBranch, setLogBranch]);

	// The log only reloads when refs or HEAD move, so focus/refresh keeps your scroll position.
	const logKey = useMemo(() => `${head}|${refs.map((r) => r.kind + r.name + r.target).join(',')}`, [refs, head]);
	useOnChange(logKey, () => {
		api
			.getAuthors()
			.then(setAuthors)
			.catch(() => setAuthors([]));
	});
	const current = refs.find((r) => r.is_current);
	const label = useMemo(() => shortNames(refs), [refs]);
	// The log is limited to one ref, so picking a tag replaces the branch and the other way round.
	const logTag = refs.some((r) => r.kind === 'Tag' && r.name === logBranch);
	const refOptions = (all: string, wanted: (r: Branch) => boolean) => [
		{ value: '', label: all },
		...refs.filter(wanted).map((r) => ({ value: r.name, label: r.name })),
	];
	// What the list already knows goes along, so the rail groups the new tab at once.
	const openWorktree = (w: Worktree) => {
		const main = worktrees.find((other) => other.is_main)?.path;
		onOpenWorktree(w.path, main && !w.is_main ? { main, branch: w.branch } : null);
	};
	// Esc closes the commit details, unless something on top of them takes it first. Capture
	// phase, so this runs before that overlay handles the key and disappears.
	useEffect(() => {
		const esc = (e: KeyboardEvent) => {
			const covered = diffFile || menu || rebaseFrom || document.querySelector('[data-overlay], :popover-open');
			if (e.key === 'Escape' && !covered) {
				setSelected(null);
			}
		};
		window.addEventListener('keydown', esc, true);
		return () => window.removeEventListener('keydown', esc, true);
	}, [diffFile, menu, rebaseFrom]);

	const toggleColumn = (key: Column) => {
		const next = { ...shown, [key]: !shown[key] };
		setShown(next);
		saveColumns(root, next);
	};
	const toggleIsolation = (name: string) => setLogBranch((on) => (on === name ? null : name));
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
			<Pane style={{ width: leftW }}>
				<BranchTree
					refs={refs}
					root={root}
					worktrees={worktrees}
					selected={selectedRef}
					marked={marked}
					pins={pins}
					onSelect={(b, e, order) => {
						const key = b.kind + b.name;
						const next = pick(e, marked, selectedRef, key, order);
						if (next) {
							setMarked(next.marked);
							setSelectedRef(next.anchor);
							return;
						}
						setMarked([]);
						setSelectedRef(key);
						setJumpTo(null);
						queueMicrotask(() => setJumpTo(b.target));
					}}
					isolated={logBranch}
					onActivate={(b) => toggleIsolation(b.name)}
					onBranchContext={(b, e) => {
						const key = b.kind + b.name;
						if (marked.length > 1 && marked.includes(key)) {
							const picked = refs.filter((r) => marked.includes(r.kind + r.name));
							return setMenu({ ...at(e), items: bulkMenu(picked, syncing, onSync) });
						}
						setMarked([]);
						const items = branchMenu(b, current, root);
						setMenu(
							b.kind === 'Tag'
								? { ...at(e), items }
								: {
										...at(e),
										items: [...(b.kind === 'LocalBranch' ? syncItems(b, syncing, onSync) : []), pinItem(b), ...items],
									},
						);
					}}
					onWorktreeContext={(w, e) => setMenu({ ...at(e), items: worktreeMenu(w, openWorktree) })}
					worktreeAction={
						<Button
							variant="quiet"
							icon
							title="New worktree"
							aria-label="New worktree"
							onClick={() => newWorktree(root, null, 'HEAD')}
						>
							<PlusIcon aria-hidden="true" />
						</Button>
					}
				/>
			</Pane>
			<Splitter onResize={(dx) => setLeftW((w) => Math.max(160, Math.min(600, w + dx)))} />
			<Pane className="@container min-w-90 flex-1">
				<PaneBar className="flex-wrap">
					<SearchField
						className="min-w-48"
						placeholder="Text or hash"
						value={filter}
						onChange={(e) => setFilter(e.target.value)}
					/>
					<Track>
						<Select
							className={cn('max-w-40', { 'text-primary': logBranch && !logTag })}
							label="Branch shown in the log"
							placeholder="Branch"
							value={logTag ? '' : (logBranch ?? '')}
							onChange={(v) => setLogBranch(v || null)}
							options={refOptions('Any branch', (r) => r.kind !== 'Tag')}
						/>
						<Select
							className={cn('max-w-40', { 'text-primary': logTag })}
							label="Tag shown in the log"
							placeholder="Tag"
							value={logTag ? (logBranch ?? '') : ''}
							onChange={(v) => setLogBranch(v || null)}
							options={refOptions('Any tag', (r) => r.kind === 'Tag')}
						/>
						<Select
							className={cn('max-w-40', { 'text-primary': author })}
							label="Author shown in the log"
							placeholder="Author"
							value={author}
							onChange={setAuthor}
							options={[{ value: '', label: 'Any author' }, ...authors.map((a) => ({ value: a, label: a }))]}
						/>
					</Track>
					<ColumnsMenu shown={shown} onToggle={toggleColumn} />
				</PaneBar>
				<LogTable
					version={logKey}
					branch={logBranch}
					selected={selected}
					onSelect={setSelected}
					jumpTo={jumpTo}
					tip={refs.find((r) => r.kind + r.name === selectedRef)?.target ?? null}
					filter={filter}
					author={author}
					columns={shown}
					label={label}
					onContext={(r, e) => {
						setContext(r.commit.hash);
						setMenu({ ...at(e), items: commitMenu(r, current, root, setRebaseFrom) });
					}}
					context={context}
				/>
			</Pane>
			{selected && (
				<>
					<Splitter onResize={(dx) => setRightW((w) => Math.max(240, Math.min(800, w - dx)))} />
					<Pane style={{ width: rightW }}>
						<CommitDetails hash={selected} onOpenFile={setDiffFile} onClose={() => setSelected(null)} />
					</Pane>
				</>
			)}
			{diffFile && selected && (
				<DiffOverlay
					key={selected}
					oldPath={diffFile.old_path}
					hash={selected}
					title={diffFile.old_path ? `${diffFile.old_path} → ${diffFile.path}` : diffFile.path}
					load={() => api.getFileDiff(selected, diffFile)}
					onClose={() => setDiffFile(null)}
				/>
			)}
			{rebaseFrom && (
				<RebaseDialog from={rebaseFrom} branch={current?.name ?? 'HEAD'} onClose={() => setRebaseFrom(null)} />
			)}
			<ContextMenu
				menu={menu}
				onClose={() => {
					setMenu(null);
					setContext(null);
				}}
			/>
		</div>
	);
}
