import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../api';
import type { FileText } from '../bindings/FileText';
import { buildTree, compactTree, type TreeNode } from '../branches/buildTree';
import Caret from '../ui/Caret';
import { cn } from '../ui/cn';
import { editorTheme } from '../ui/DiffView';
import FileIcon from '../ui/FileIcon';
import { highlight, languageFor } from '../ui/highlight';
import Splitter from '../ui/Splitter';
import { card, column, columns, empty, list, row, sectionHeader, small } from '../ui/styles';

/** Read-only browser for the files of the checked-out commit. */
export default function FilesTab() {
	const [paths, setPaths] = useState<string[]>([]);
	const [sel, setSel] = useState<string | null>(null);
	const [content, setContent] = useState<FileText | null>(null);
	const [leftW, setLeftW] = useState(320);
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
		<div className={columns}>
			<div className={column} style={{ width: leftW }}>
				<div className={cn(sectionHeader, 'px-4')}>Files</div>
				<div className={list}>
					{tree.map((n) => (
						<Node key={n.label + (n.fullName ?? '/')} node={n} depth={0} selected={sel} onSelect={setSel} />
					))}
				</div>
			</div>
			<Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
			<div className={cn(card, 'flex min-h-0 min-w-0 flex-1 flex-col bg-editor')}>
				{!sel && <div className={empty}>Select a file to read it.</div>}
				{sel && !content && <div className={empty}>Loading…</div>}
				{sel && content?.binary && <div className={empty}>Binary file</div>}
				{sel && content && !content.binary && <Reader path={sel} text={content.text} />}
			</div>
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

function Node(p: { node: TreeNode; depth: number; selected: string | null; onSelect: (path: string) => void }) {
	const [open, setOpen] = useState(false);
	const { node, depth } = p;
	const pad = { paddingLeft: 8 + depth * 16 };
	if (node.fullName) {
		const path = node.fullName;
		return (
			<button
				type="button"
				className={cn(row, {
					'bg-white/10 text-fg-strong': p.selected === path,
					'hover:bg-row-hover': p.selected !== path,
				})}
				style={pad}
				onClick={() => p.onSelect(path)}
				title={path}
			>
				<FileIcon path={path} />
				<span className="min-w-0 truncate">{node.label}</span>
			</button>
		);
	}
	return (
		<>
			<button type="button" className={cn(row, 'hover:bg-row-hover')} style={pad} onClick={() => setOpen(!open)}>
				<Caret open={open} /> <span className={cn(small, 'min-w-0 truncate text-sm')}>{node.label}</span>
			</button>
			{open && node.children.map((c) => <Node key={c.label + (c.fullName ?? '/')} {...p} node={c} depth={depth + 1} />)}
		</>
	);
}
