import { XIcon } from '@phosphor-icons/react';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api';
import type { BlameLine } from '../bindings/BlameLine';
import type { FileText } from '../bindings/FileText';
import type { TreeFile } from '../bindings/TreeFile';
import { buildTree, compactTree, type TreeNode } from '../branches/buildTree';
import { Checkout } from '../selection/Selection';
import { blameEnabled } from '../settings/blame';
import Caret from '../ui/Caret';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import { DiffPane, Reader } from '../ui/DiffView';
import FileIcon from '../ui/FileIcon';

import SearchField, { searchBar } from '../ui/SearchField';
import Splitter from '../ui/Splitter';
import { button, card, column, columns, empty, list, mono, panelHead, row, small } from '../ui/styles';
import FileTabs, { useFileTabs } from './FileTabs';
import HistoryPanel from './HistoryPanel';
import { useCommitDiff } from './useCommitDiff';
import { useHidden } from './useHidden';
import { useMarks } from './useMarks';

const MAX_MATCHES = 500;

export type Jump = { path: string; line?: number };

/** Read-only browser for the files of the checked-out commit. `jump` opens a file, at a line, from elsewhere in the app. */
export default function FilesTab({
	onShowCommit,
	jump,
	onJumped,
}: {
	onShowCommit: (hash: string) => void;
	jump: Jump | null;
	onJumped: () => void;
}) {
	const [files, setFiles] = useState<TreeFile[]>([]);
	const [sel, setSel] = useState<string | null>(null);
	const [content, setContent] = useState<FileText | null>(null);
	const [blame, setBlame] = useState<BlameLine[]>([]);
	const [showBlame, setShowBlame] = useState(blameEnabled);
	const [leftW, setLeftW] = useState(320);
	const [menu, setMenu] = useState<MenuState>(null);
	const [history, setHistory] = useState<string | null>(null);
	const diff = useCommitDiff(history);
	// An open history panel follows the selected file.
	const [line, setLine] = useState<number | undefined>();
	const { tabs, pin, open, drop } = useFileTabs();
	const { marked, mark, isPicked, clear } = useMarks(sel);
	const select = (path: string, pinned = false) => {
		open(path, pinned);
		if (path !== sel) {
			setContent(null);
		}
		setLine(undefined);
		setSel(path);
		setHistory((h) => h && path);
		diff.clear();
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: only a new jump matters.
	useEffect(() => {
		if (jump) {
			setQ('');
			clear(jump.path);
			select(jump.path);
			setLine(jump.line);
			onJumped();
		}
	}, [jump]);
	const close = (path: string) => {
		const next = drop(path);
		if (path === sel) {
			setSel(next);
			setContent(null);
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
	const repo = useContext(Checkout);
	const root = repo?.root ?? '';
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

	useEffect(() => {
		const sync = () => setShowBlame(blameEnabled());
		window.addEventListener('cacti:blame', sync);
		return () => window.removeEventListener('cacti:blame', sync);
	}, []);

	const revision = repo?.head.short_hash;
	// biome-ignore lint/correctness/useExhaustiveDependencies: HEAD determines which snapshot the backend reads.
	useLayoutEffect(() => {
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
	}, [revision, stamp]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: HEAD determines which snapshot the backend reads.
	useLayoutEffect(() => {
		let live = true;
		setContent(null);
		if (sel) {
			api.getFileText(sel).then(
				(result) => {
					if (live) {
						setContent(result);
					}
				},
				() => {
					if (live) {
						setContent({ text: '', binary: false });
					}
				},
			);
		}
		return () => {
			live = false;
		};
	}, [sel, revision]);

	// Blame follows the text, so the file shows first; the stamp refreshes it with edits.
	// biome-ignore lint/correctness/useExhaustiveDependencies: HEAD and the stamp mark new blame.
	useEffect(() => {
		let live = true;
		if (!sel || !showBlame) {
			setBlame([]);
			return;
		}
		api.getFileBlame(sel).then(
			(result) => live && setBlame((old) => (JSON.stringify(old) === JSON.stringify(result) ? old : result)),
			() => live && setBlame([]),
		);
		return () => {
			live = false;
		};
	}, [sel, showBlame, revision, stamp]);

	return (
		<div className="flex min-h-0 min-w-0 flex-1 flex-col">
			<div className={columns}>
				<div className={column} style={{ width: leftW }}>
					<div className={searchBar}>
						<SearchField
							placeholder="Search..."
							value={q}
							onChange={(e) => {
								setQ(e.target.value);
								clear();
							}}
						/>
					</div>
					<div className={list}>
						{matches?.map((path) => (
							<button
								type="button"
								key={path}
								className={cn(row, {
									'bg-on-neutral/10 text-on-neutral': isPicked(path),
									'hover:bg-on-neutral/5': !isPicked(path),
									'text-caution': untracked.has(path) && !isPicked(path),
								})}
								data-path={path}
								onClick={(e) => mark(path, e) || select(path)}
								onDoubleClick={() => pin(path)}
								onContextMenu={(e) => onContext(path, e)}
								title={path}
							>
								<FileIcon path={path} />
								<span className="shrink-0">{path.slice(path.lastIndexOf('/') + 1)}</span>
								<span className={cn(small, 'min-w-0 truncate text-on-neutral-variant')}>
									{path.slice(0, path.lastIndexOf('/') + 1)}
								</span>
							</button>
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
									onSelect={select}
									onPin={pin}
									onContext={onContext}
								/>
							))}
					</div>
				</div>
				<Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
				<div className={cn(card, 'flex min-h-0 min-w-0 flex-1 flex-col bg-neutral-container')}>
					<FileTabs tabs={tabs} active={sel} onSelect={select} onPin={pin} onClose={close} />
					{diff.view && (
						<div className={cn(panelHead, 'border-outline-variant border-b')}>
							<span className={cn(mono, 'min-w-0 truncate text-on-neutral')}>{sel}</span>
							<span className={cn(mono, 'text-on-neutral-variant')}>@ {diff.view.hash.slice(0, 7)}</span>
							<div className="flex-1" />
							<button type="button" className={button.icon} onClick={diff.clear} aria-label="Show file">
								<XIcon size={16} aria-hidden="true" />
							</button>
						</div>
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
				</div>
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
	onSelect: (path: string) => void;
	onPin: (path: string) => void;
	onContext: (path: string, e: React.MouseEvent) => void;
}) {
	const [open, setOpen] = useState(false);
	const { node, depth } = p;
	const folder = p.dir + node.label;
	const pad = { paddingLeft: 8 + depth * 16 };
	// Ignored folders arrive opened into files, so look for any untracked file inside, and no tracked one.
	const dim = !node.fullName && isUntracked(node, folder, p.untracked);
	if (node.fullName) {
		const path = node.fullName;
		return (
			<button
				type="button"
				className={cn(row, {
					'bg-on-neutral/10 text-on-neutral': p.isPicked(path),
					'hover:bg-on-neutral/5': !p.isPicked(path),
					'text-caution': p.untracked.has(path) && !p.isPicked(path),
				})}
				style={pad}
				data-path={path}
				onClick={(e) => p.mark(path, e) || p.onSelect(path)}
				onDoubleClick={() => p.onPin(path)}
				onContextMenu={(e) => p.onContext(path, e)}
				title={path}
			>
				<FileIcon path={path} />
				<span className="min-w-0 truncate">{node.label}</span>
			</button>
		);
	}
	return (
		<>
			<button
				type="button"
				className={cn(row, {
					'bg-on-neutral/10 text-on-neutral': p.isPicked(folder),
					'hover:bg-on-neutral/5': !p.isPicked(folder),
					'text-caution': dim && !p.isPicked(folder),
				})}
				style={pad}
				data-path={folder}
				onClick={(e) => p.mark(folder, e) || setOpen(!open)}
				onContextMenu={(e) => p.onContext(folder, e)}
			>
				<Caret open={open} /> <span className={cn(small, 'min-w-0 truncate text-body')}>{node.label}</span>
			</button>
			{open &&
				node.children.map((c) => (
					<Node key={c.label + (c.fullName ?? '/')} {...p} node={c} depth={depth + 1} dir={`${folder}/`} />
				))}
		</>
	);
}
