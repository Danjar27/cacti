import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { ClockCounterClockwiseIcon, XIcon } from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api';
import type { FileText } from '../bindings/FileText';
import { buildTree, compactTree, type TreeNode } from '../branches/buildTree';
import { loadBindings, prettyCombo, useHintKeyHeld } from '../hotkeys';
import Caret from '../ui/Caret';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import { DiffPane, editorTheme } from '../ui/DiffView';
import FileIcon from '../ui/FileIcon';
import { highlight, languageFor } from '../ui/highlight';
import Splitter from '../ui/Splitter';
import {
	button,
	card,
	column,
	columns,
	empty,
	keyHint,
	list,
	mono,
	panelHead,
	row,
	sectionHeader,
	small,
} from '../ui/styles';
import HistoryPanel from './HistoryPanel';
import { useCommitDiff } from './useCommitDiff';

/** Read-only browser for the files of the checked-out commit. */
export default function FilesTab({ onShowCommit }: { onShowCommit: (hash: string) => void }) {
	const [paths, setPaths] = useState<string[]>([]);
	const [sel, setSel] = useState<string | null>(null);
	const [content, setContent] = useState<FileText | null>(null);
	const [leftW, setLeftW] = useState(320);
	const [menu, setMenu] = useState<MenuState>(null);
	const [history, setHistory] = useState<string | null>(null);
	const diff = useCommitDiff(history);
	const hints = useHintKeyHeld();
	// An open history panel follows the selected file.
	const select = (path: string) => {
		setSel(path);
		setHistory((h) => h && path);
		diff.clear();
	};
	useEffect(() => {
		const toggle = () => setHistory((h) => (h ? null : sel));
		window.addEventListener('cacti:history', toggle);
		return () => window.removeEventListener('cacti:history', toggle);
	}, [sel]);
	const onContext = (path: string, e: React.MouseEvent) => {
		e.preventDefault();
		setMenu({ x: e.clientX, y: e.clientY, items: [{ label: 'Show history…', onClick: () => setHistory(path) }] });
	};
	const tree = useMemo(() => compactTree(buildTree(paths)), [paths]);

	const loadContent = useCallback((path: string | null) => {
		if (path) {
			api
				.getFileText(path)
				.then(setContent)
				.catch(() => setContent({ text: '', binary: false }));
		}
	}, []);
	const selRef = useRef(sel);
	selRef.current = sel;

	// HEAD can move (commit, checkout, pull), so reload on the same signals the app refreshes on.
	useEffect(() => {
		const load = () => {
			api
				.getTreeFiles()
				.then(setPaths)
				.catch(() => setPaths([]));
			loadContent(selRef.current);
		};
		load();
		window.addEventListener('cacti:changed', load);
		window.addEventListener('focus', load);
		return () => {
			window.removeEventListener('cacti:changed', load);
			window.removeEventListener('focus', load);
		};
	}, [loadContent]);

	useEffect(() => {
		setContent(null);
		loadContent(sel);
	}, [sel, loadContent]);

	return (
		<div className="flex min-h-0 min-w-0 flex-1 flex-col">
			<div className={columns}>
				<div className={column} style={{ width: leftW }}>
					<div className={cn(sectionHeader, 'px-4')}>Files</div>
					<div className={list}>
						{tree.map((n) => (
							<Node
								key={n.label + (n.fullName ?? '/')}
								node={n}
								depth={0}
								dir=""
								selected={sel}
								onSelect={select}
								onContext={onContext}
							/>
						))}
					</div>
				</div>
				<Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
				<div className={cn(card, 'flex min-h-0 min-w-0 flex-1 flex-col bg-editor')}>
					{sel && (
						<div className={cn(panelHead, 'border-border border-b')}>
							<button
								type="button"
								className={cn(button.icon, 'relative')}
								onClick={() => setHistory(history ? null : sel)}
								aria-label="Show history"
								title="Show history"
							>
								<ClockCounterClockwiseIcon size={16} aria-hidden="true" />
								{hints && <span className={keyHint}>{prettyCombo(loadBindings().history)}</span>}
							</button>
							<span className={cn(mono, 'min-w-0 truncate text-fg-strong')}>{sel}</span>
							{diff.view && <span className={cn(mono, 'text-muted')}>@ {diff.view.hash.slice(0, 7)}</span>}
							<div className="flex-1" />
							{diff.view && (
								<button type="button" className={button.icon} onClick={diff.clear} aria-label="Show file">
									<XIcon size={16} aria-hidden="true" />
								</button>
							)}
						</div>
					)}
					{diff.view && <DiffPane diff={diff.view.diff} error={diff.view.error} />}
					{!diff.view && !sel && <div className={empty}>Select a file to read it.</div>}
					{!diff.view && sel && !content && <div className={empty}>Loading…</div>}
					{!diff.view && sel && content?.binary && <div className={empty}>Binary file</div>}
					{!diff.view && sel && content && !content.binary && <Reader path={sel} text={content.text} />}
				</div>
			</div>
			{history && (
				<HistoryPanel
					path={history}
					onShowCommit={onShowCommit}
					file={paths.includes(history)}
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

function Reader({ path, text }: { path: string; text: string }) {
	const host = useRef<HTMLDivElement>(null);
	useEffect(() => {
		let view: EditorView | undefined;
		let stale = false;
		languageFor(path).then((lang) => {
			if (stale || !host.current) {
				return;
			}
			view = new EditorView({
				parent: host.current,
				state: EditorState.create({
					doc: text,
					extensions: [
						lineNumbers(),
						EditorView.editable.of(false),
						EditorState.readOnly.of(true),
						editorTheme,
						highlight,
						lang ?? [],
					],
				}),
			});
		});
		return () => {
			stale = true;
			view?.destroy();
		};
	}, [path, text]);
	return <div className="min-h-0 flex-1 overflow-auto [&_.cm-editor]:h-full" ref={host} />;
}

function Node(p: {
	node: TreeNode;
	depth: number;
	dir: string;
	selected: string | null;
	onSelect: (path: string) => void;
	onContext: (path: string, e: React.MouseEvent) => void;
}) {
	const [open, setOpen] = useState(false);
	const { node, depth } = p;
	const folder = p.dir + node.label;
	const pad = { paddingLeft: 8 + depth * 16 };
	if (node.fullName) {
		const path = node.fullName;
		return (
			<button
				type="button"
				className={cn(row, {
					'bg-selected text-fg-strong': p.selected === path,
					'hover:bg-row-hover': p.selected !== path,
				})}
				style={pad}
				onClick={() => p.onSelect(path)}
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
				className={cn(row, 'hover:bg-row-hover')}
				style={pad}
				onClick={() => setOpen(!open)}
				onContextMenu={(e) => p.onContext(folder, e)}
			>
				<Caret open={open} /> <span className={cn(small, 'min-w-0 truncate text-sm')}>{node.label}</span>
			</button>
			{open &&
				node.children.map((c) => (
					<Node key={c.label + (c.fullName ?? '/')} {...p} node={c} depth={depth + 1} dir={`${folder}/`} />
				))}
		</>
	);
}
