import { useEffect, useState } from 'react';
import { act } from '../actions';
import * as api from '../api';
import type { FileChange } from '../bindings/FileChange';
import type { FileDiff } from '../bindings/FileDiff';
import type { Stash } from '../bindings/Stash';
import { openInFiles } from '../files/openInFiles';
import Button from '../ui/Button';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import { ask, confirmDanger } from '../ui/Dialog';
import DiffView from '../ui/DiffView';
import FileTree from '../ui/FileTree';
import { Pane, PaneBar } from '../ui/Pane';
import { quiet, Row, RowList } from '../ui/Row';
import { SectionHeader } from '../ui/Section';
import Splitter from '../ui/Splitter';
import { columns, empty, mono, small } from '../ui/styles';

const ago = (ts: number) => {
	const s = Date.now() / 1000 - ts;
	if (s < 3600) {
		return `${Math.max(1, Math.round(s / 60))}m ago`;
	}
	if (s < 86400) {
		return `${Math.round(s / 3600)}h ago`;
	}
	return `${Math.round(s / 86400)}d ago`;
};

/** The Stashes view: the stashes, the files in the selected one and their diff. */
export default function StashesTab({ version }: { version: number }) {
	const [stashes, setStashes] = useState<Stash[]>([]);
	const [sel, setSel] = useState<Stash | null>(null);
	const [files, setFiles] = useState<FileChange[]>([]);
	const [file, setFile] = useState<FileChange | null>(null);

	const [loaded, setLoaded] = useState<{ hash: string; diff: FileDiff } | null>(null);
	const hash = sel?.hash;
	const diff = loaded?.hash === hash ? loaded?.diff : null;
	const [menu, setMenu] = useState<MenuState>(null);
	const [leftW, setLeftW] = useState(320);
	const [midW, setMidW] = useState(280);

	useEffect(() => {
		let live = true;
		api.getStashes().then((list) => {
			if (!live) {
				return;
			}
			setStashes(list);
			setSel((cur) => list.find((s) => s.hash === cur?.hash) ?? list[0] ?? null);
		});
		return () => {
			live = false;
		};
	}, [version]);

	useEffect(() => {
		setFiles([]);
		setFile(null);
		setLoaded(null);
		if (!hash) {
			return;
		}
		let live = true;
		api.getStashFiles(hash).then((fs) => {
			if (!live) {
				return;
			}
			setFiles(fs);
			setFile(fs[0] ?? null);
		});
		return () => {
			live = false;
		};
	}, [hash]);

	useEffect(() => {
		if (!hash || !file) {
			return setLoaded(null);
		}
		setLoaded(null);
		let live = true;
		api.getStashDiff(hash, file).then(
			(d) => {
				if (live) {
					setLoaded({ hash, diff: d });
				}
			},
			() => {
				if (live) {
					setLoaded(null);
				}
			},
		);
		return () => {
			live = false;
		};
	}, [hash, file]);

	const drop = async (s: Stash) => {
		if (await confirmDanger('Drop stash', `Drop “${s.message}”? Its changes are lost.`, 'Drop')) {
			await act({ type: 'StashDrop', index: s.index }, 'Stash dropped');
		}
	};
	const branch = async (s: Stash) => {
		const r = await ask({ title: 'New branch from stash', input: { label: 'Branch name' }, ok: 'Create' });
		if (r) {
			await act({ type: 'StashBranch', index: s.index, name: r.value }, `Created ${r.value} from stash`);
		}
	};

	if (stashes.length === 0) {
		return (
			<Pane className={cn(empty, 'mx-(--pane-gap) flex-1 items-center justify-center')}>
				No stashes. Use “Stash…” in Changes to shelve work in progress.
			</Pane>
		);
	}

	return (
		<div className={columns}>
			<Pane className="pt-2" style={{ width: leftW }}>
				<SectionHeader count={stashes.length}>Stashes</SectionHeader>
				<RowList>
					{stashes.map((s) => (
						<Row
							tall
							key={s.hash}
							selected={sel?.hash === s.hash}
							onClick={() => setSel(s)}
							onContextMenu={(e) => {
								e.preventDefault();
								setSel(s);
								setMenu({
									x: e.clientX,
									y: e.clientY,
									items: [
										{ label: 'Pop', onClick: () => act({ type: 'StashPop', index: s.index }, 'Stash popped') },
										{ label: 'Apply', onClick: () => act({ type: 'StashApply', index: s.index }, 'Stash applied') },
										{ label: 'New branch from stash…', onClick: () => branch(s) },
										'sep',
										{ label: 'Drop…', onClick: () => drop(s) },
									],
								});
							}}
						>
							<span className="max-w-full overflow-hidden text-ellipsis">{s.message}</span>
							<span className={cn(small, quiet)}>
								stash@{`{${s.index}}`} · on {s.branch} · {ago(s.timestamp)}
							</span>
						</Row>
					))}
				</RowList>
				{sel && (
					<PaneBar>
						<Button variant="primary" onClick={() => act({ type: 'StashApply', index: sel.index }, 'Stash applied')}>
							Apply
						</Button>
						<Button onClick={() => act({ type: 'StashPop', index: sel.index }, 'Stash popped')}>Pop</Button>
						<Button onClick={() => branch(sel)}>Branch…</Button>
						<div className="flex-1" />
						<Button variant="danger" onClick={() => drop(sel)}>
							Drop
						</Button>
					</PaneBar>
				)}
			</Pane>
			<Splitter onResize={(dx) => setLeftW((w) => Math.max(200, Math.min(600, w + dx)))} />
			<Pane className="pt-2" style={{ width: midW }}>
				<SectionHeader>
					{files.length} {files.length === 1 ? 'file' : 'files'}
				</SectionHeader>
				<RowList>
					<FileTree
						files={files}
						selected={file?.path}
						onSelect={setFile}
						onContext={(f, e) =>
							sel &&
							setMenu({
								x: e.clientX,
								y: e.clientY,
								items: [
									openInFiles(f),
									{
										label: 'Apply this file only',
										onClick: () =>
											act(
												{ type: 'StashApplyFile', hash: sel.hash, path: f.path, untracked: f.status === 'Untracked' },
												`Restored ${f.path}`,
											),
									},
								],
							})
						}
					/>
				</RowList>
			</Pane>
			<Splitter onResize={(dx) => setMidW((w) => Math.max(180, Math.min(600, w + dx)))} />
			<Pane className="flex-1">
				{file && (
					<PaneBar>
						<span className={cn(mono, 'min-w-0 truncate px-2 text-on-neutral')}>{file.path}</span>
					</PaneBar>
				)}
				{diff && sel && file && file.path === diff.path ? (
					<DiffView
						comparison={
							file.status === 'Untracked' ? `stash ${sel.hash} (untracked)` : `stash ${sel.hash}^1 → ${sel.hash}`
						}
						oldPath={file.old_path}
						diff={diff}
					/>
				) : (
					<div className={empty}>{file ? 'Loading…' : 'Select a file'}</div>
				)}
			</Pane>
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</div>
	);
}
