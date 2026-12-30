import { TargetIcon, XIcon } from '@phosphor-icons/react';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api';
import type { LineChange } from '../bindings/LineChange';
import type { TreeFile } from '../bindings/TreeFile';
import { buildTree, compactTree, type TreeNode } from '../branches/buildTree';
import { Checkout } from '../selection/Selection';
import Button from '../ui/Button';
import Caret from '../ui/Caret';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import { DiffPane, Reader } from '../ui/DiffView';
import FileIcon from '../ui/FileIcon';
import { LineCounts } from '../ui/FileTree';
import { Pane, PaneBar } from '../ui/Pane';
import { quiet, Row, RowList } from '../ui/Row';
import SearchField from '../ui/SearchField';
import Splitter from '../ui/Splitter';
import { columns, empty, mono, small } from '../ui/styles';
import { useOnChange, useOnChangeBeforePaint } from '../useOnChange';
import FileTabs, { useFileTabs } from './FileTabs';
import HistoryPanel from './HistoryPanel';
import { useCommitDiff } from './useCommitDiff';
import { useFileContent } from './useFileContent';
import { useFolders } from './useFolders';
import { useHidden } from './useHidden';
import { useLineChanges } from './useLineChanges';
import { useMarks } from './useMarks';

const MAX_MATCHES = 500;

export type Jump = { path: string; line?: number };

/** Read-only browser for the files of the checked-out commit. `jump` opens a file, at a line, from elsewhere in the app. */
export default function FilesTab({
	onShowCommit,
	jump,
	onJumped,
	onFile,
}: {
	onShowCommit: (hash: string) => void;
	jump: Jump | null;
	onJumped: () => void;
	/** Told which file is being read, and null on leaving the tab. */
	onFile?: (path: string | null) => void;
}) {
	const [files, setFiles] = useState<TreeFile[]>([]);
	const repo = useContext(Checkout);
	const root = repo?.root ?? '';
	const [leftW, setLeftW] = useState(320);
	const [menu, setMenu] = useState<MenuState>(null);
	const [history, setHistory] = useState<string | null>(null);
	const diff = useCommitDiff(history);
	// An open history panel follows the selected file.
	const [line, setLine] = useState<number | undefined>();
	const { tabs, sel, setSel, pin, open, drop } = useFileTabs(root);
	const { marked, mark, isPicked, clear } = useMarks(sel);
	useEffect(() => {
		onFile?.(sel);
		return () => onFile?.(null);
	}, [sel, onFile]);
	const select = (path: string, pinned = false) => {
		open(path, pinned);
		setLine(undefined);
		setSel(path);
		setHistory((h) => h && path);
		diff.clear();
	};
	useOnChange(jump, () => {
		if (jump) {
			// Pinned: a file sent from elsewhere must not replace the preview that was open.
			select(jump.path, true);
			show(jump.path);
			setLine(jump.line);
			onJumped();
		}
	});
	const close = (path: string) => {
		const next = drop(path);
		if (path === sel) {
			setSel(next);
			setHistory((h) => h && next);
			diff.clear();
		}
	};
	const closeActive = useRef(() => {});
	closeActive.current = () => sel && close(sel);
	useEffect(() => {
		const onClose = () => closeActive.current();
		window.addEventListener('cacti:closeFile', onClose);
		return () => window.removeEventListener('cacti:closeFile', onClose);
	}, []);
	useEffect(() => {
		const toggle = () => setHistory((h) => (h ? null : sel));
		window.addEventListener('cacti:history', toggle);
		return () => window.removeEventListener('cacti:history', toggle);
	}, [sel]);
	const { keep, menuItem } = useHidden(root);
	const onContext = (path: string, e: React.MouseEvent) => {
		e.preventDefault();
		const many = marked.length > 1 && marked.includes(path);
		if (!many) {
			clear(path);
		}
		setMenu({
			x: e.clientX,
			y: e.clientY,
			items: many
				? [menuItem(...marked)]
				: [{ label: 'Show history…', onClick: () => setHistory(path) }, menuItem(path)],
		});
	};
	const paths = useMemo(() => files.filter(keep).map((f) => f.path), [files, keep]);
	const untracked = useMemo(() => new Set(files.filter((f) => f.untracked).map((f) => f.path)), [files]);
	const tree = useMemo(() => compactTree(buildTree(paths)), [paths]);
	const [q, setQ] = useState('');
	const folders = useFolders();
	/** Leaves the search and shows the file in the tree. */
	const show = (path: string) => {
		setQ('');
		clear(path);
		folders.reveal(path);
	};
	// The index: lowercased once per load, so each keystroke is a single pass of substring checks.
	const index = useMemo(() => paths.map((p) => [p, p.toLowerCase()] as const), [paths]);
	const words = useMemo(() => q.split(/\s+/).filter(Boolean), [q]);
	const matches = useMemo(() => {
		if (!words.length) {
			return null;
		}
		return index
			.filter(([, low]) => words.every((w) => low.includes(w.toLowerCase())))
			.map(([p]) => p)
			.slice(0, MAX_MATCHES);
	}, [index, words]);
	// Uncommitted edits arrive with window focus and repo changes.
	const [stamp, setStamp] = useState(0);
	useEffect(() => {
		const bump = () => setStamp((n) => n + 1);
		window.addEventListener('cacti:changed', bump);
		window.addEventListener('focus', bump);
		return () => {
			window.removeEventListener('cacti:changed', bump);
			window.removeEventListener('focus', bump);
		};
	}, []);

	const revision = repo?.head.short_hash;
	const lines = useLineChanges(revision, stamp);
	const { content, blame } = useFileContent(sel, revision, stamp);
	useOnChangeBeforePaint(`${revision} ${stamp}`, () => {
		let live = true;
		api.getTreeFiles().then(
			(result) => {
				if (live) {
					setFiles((old) => (JSON.stringify(old) === JSON.stringify(result) ? old : result));
				}
			},
			() => {
				if (live) {
					setFiles([]);
				}
			},
		);
		return () => {
			live = false;
		};
	});

	return (
		<div className="flex min-h-0 min-w-0 flex-1 flex-col">
			<div className={columns}>
				<Pane style={{ width: leftW }}>
					<PaneBar>
						<SearchField
							placeholder="Search..."
							value={q}
							onChange={(e) => {
								setQ(e.target.value);
								clear();
							}}
						/>
						<Button
							variant="quiet"
							icon
							disabled={!sel}
							title="Show current file in the tree"
							aria-label="Show current file in the tree"
							onClick={() => sel && show(sel)}
						>
							<TargetIcon size={16} aria-hidden="true" />
						</Button>
					</PaneBar>
					<RowList ref={folders.list}>
						{matches?.map((path) => (
							<Row
								key={path}
								selected={isPicked(path)}
								className={cn({ 'text-caution': untracked.has(path) && !isPicked(path) })}
								data-path={path}
								onClick={(e) => mark(path, e) || select(path)}
								onDoubleClick={() => pin(path)}
								onContextMenu={(e) => onContext(path, e)}
								title={path}
							>
								<FileIcon path={path} />
								<span className="shrink-0">{path.slice(path.lastIndexOf('/') + 1)}</span>
								<span className={cn(small, 'min-w-0 truncate', quiet)}>{path.slice(0, path.lastIndexOf('/') + 1)}</span>
								<LineCounts change={lines.get(path)} />
							</Row>
						))}
						{matches?.length === 0 && <div className={empty}>No files match.</div>}
						{!matches &&
							tree.map((n) => (
								<Node
									key={n.label + (n.fullName ?? '/')}
									node={n}
									depth={0}
									dir=""
									isPicked={isPicked}
									mark={mark}
									untracked={untracked}
									lines={lines}
									openFolders={folders.openFolders}
									onToggle={folders.toggle}
									onSelect={select}
									onPin={pin}
									onContext={onContext}
								/>
							))}
					</RowList>
				</Pane>
				<Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
				<Pane className="flex-1">
					<FileTabs tabs={tabs} active={sel} onSelect={select} onPin={pin} onClose={close} />
					{diff.view && (
						<PaneBar>
							<span className={cn(mono, 'min-w-0 truncate pl-2 text-on-neutral')}>{sel}</span>
							<span className={cn(mono, 'text-on-neutral-variant')}>@ {diff.view.hash.slice(0, 7)}</span>
							<div className="flex-1" />
							<Button variant="quiet" icon onClick={diff.clear} aria-label="Show file">
								<XIcon size={16} aria-hidden="true" />
							</Button>
						</PaneBar>
					)}
					{diff.view && (
						<DiffPane
							comparison={`commit ${diff.view.hash}^ → ${diff.view.hash}`}
							oldPath={diff.view.oldPath}
							diff={diff.view.diff}
							error={diff.view.error}
						/>
					)}
					{!diff.view && !sel && <div className={empty}>Select a file to read it.</div>}
					{!diff.view && sel && !content && <div className={empty}>Loading…</div>}
					{!diff.view && sel && content?.binary && <div className={empty}>Binary file</div>}
					{!diff.view && sel && content && !content.binary && (
						<Reader
							key={sel}
							path={sel}
							text={content.text}
							find={words}
							blame={blame}
							onBlame={onShowCommit}
							line={line}
						/>
					)}
				</Pane>
			</div>
			{history && (
				<HistoryPanel
					path={history}
					onShowCommit={onShowCommit}
					file={files.some((f) => f.path === history)}
					onClose={() => {
						setHistory(null);
						diff.clear();
					}}
					onOpenDiff={diff.open}
				/>
			)}
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</div>
	);
}

/** True when nothing under the folder is tracked. */
function isUntracked(node: TreeNode, path: string, untracked: Set<string>): boolean {
	if (node.fullName) {
		return untracked.has(node.fullName);
	}
	// A closed folder has no children and is listed with a trailing slash.
	return node.children.length
		? node.children.every((c) => isUntracked(c, `${path}/${c.label}`, untracked))
		: untracked.has(`${path}/`);
}

function Node(p: {
	node: TreeNode;
	depth: number;
	dir: string;
	isPicked: (path: string) => boolean;
	mark: (path: string, e: React.MouseEvent) => boolean;
	untracked: Set<string>;
	lines: Map<string, LineChange>;
	openFolders: ReadonlySet<string>;
	onToggle: (folder: string) => void;
	onSelect: (path: string) => void;
	onPin: (path: string) => void;
	onContext: (path: string, e: React.MouseEvent) => void;
}) {
	const { node, depth } = p;
	const folder = p.dir + node.label;
	const open = p.openFolders.has(folder);
	// Ignored folders arrive opened into files, so look for any untracked file inside, and no tracked one.
	const dim = !node.fullName && isUntracked(node, folder, p.untracked);
	if (node.fullName) {
		const path = node.fullName;
		return (
			<Row
				selected={p.isPicked(path)}
				className={cn({ 'text-caution': p.untracked.has(path) && !p.isPicked(path) })}
				depth={depth}
				data-path={path}
				onClick={(e) => p.mark(path, e) || p.onSelect(path)}
				onDoubleClick={() => p.onPin(path)}
				onContextMenu={(e) => p.onContext(path, e)}
				title={path}
			>
				<FileIcon path={path} />
				<span className="min-w-0 truncate">{node.label}</span>
				<LineCounts change={p.lines.get(path)} />
			</Row>
		);
	}
	return (
		<>
			<Row
				selected={p.isPicked(folder)}
				className={cn({ 'text-caution': dim && !p.isPicked(folder) })}
				depth={depth}
				data-path={folder}
				onClick={(e) => p.mark(folder, e) || p.onToggle(folder)}
				onContextMenu={(e) => p.onContext(folder, e)}
			>
				<Caret open={open} />
				<span className={cn(small, 'min-w-0 truncate text-body')}>{node.label}</span>
			</Row>
			{open &&
				node.children.map((c) => (
					<Node key={c.label + (c.fullName ?? '/')} {...p} node={c} depth={depth + 1} dir={`${folder}/`} />
				))}
		</>
	);
}
