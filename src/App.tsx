import {
	ArrowClockwiseIcon,
	ArrowDownIcon,
	ArrowsClockwiseIcon,
	ArrowUpIcon,
	GitBranchIcon,
} from '@phosphor-icons/react';
import { open } from '@tauri-apps/plugin-dialog';
import { useCallback, useEffect, useState } from 'react';
import { act, notifyChanged } from './actions';
import * as api from './api';
import type { Branch } from './bindings/Branch';
import type { RepoInfo } from './bindings/RepoInfo';
import type { RepoOp } from './bindings/RepoOp';
import BranchesTab from './branches/BranchesTab';
import ChangesTab from './changes/ChangesTab';
import ConsoleDrawer from './console/ConsoleDrawer';
import OpBanner from './repo/OpBanner';
import OpenRepo from './repo/OpenRepo';
import StashesTab from './stashes/StashesTab';
import { cn } from './ui/cn';
import { DialogHost } from './ui/Dialog';
import { button, small } from './ui/styles';
import { ToastHost } from './ui/Toast';

export type Tab = 'branches' | 'stashes' | 'changes';

export default function App() {
	const [repo, setRepo] = useState<RepoInfo | null>(null);
	const [tab, setTab] = useState<Tab>('branches');
	const [consoleOpen, setConsoleOpen] = useState(false);
	const [openError, setOpenError] = useState<string | null>(null);
	// Bumped whenever the repository may have changed; every view reloads on it.
	const [version, setVersion] = useState(0);
	const [current, setCurrent] = useState<Branch | null>(null);
	const [counts, setCounts] = useState({ changes: 0, conflicts: 0, stashes: 0 });
	const [op, setOp] = useState<RepoOp | null>(null);
	const [busy, setBusy] = useState<string | null>(null);

	const openPath = useCallback(async (path: string) => {
		try {
			setRepo(await api.openRepo(path));
			setOpenError(null);
			setVersion((v) => v + 1);
		} catch (e) {
			setOpenError(String(e));
		}
	}, []);

	const pickRepo = useCallback(async () => {
		const dir = await open({ directory: true, multiple: false, title: 'Open Git repository' });
		if (typeof dir === 'string') {
			await openPath(dir);
		}
	}, [openPath]);

	useEffect(() => {
		api.startupPath().then((p) => {
			if (p) {
				openPath(p);
			}
		});
	}, [openPath]);

	useEffect(() => {
		const changed = () => setVersion((v) => v + 1);
		const onKey = (e: KeyboardEvent) => {
			if (e.metaKey && e.key.toLowerCase() === 'o') {
				e.preventDefault();
				pickRepo();
			}
		};
		window.addEventListener('cacti:changed', changed);
		window.addEventListener('focus', changed);
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('cacti:changed', changed);
			window.removeEventListener('focus', changed);
			window.removeEventListener('keydown', onKey);
		};
	}, [pickRepo]);

	// Header state: branch, ahead/behind, counts, in-progress operation.
	useEffect(() => {
		if (!repo) {
			return;
		}
		api
			.getRepoInfo()
			.then(setRepo)
			.catch(() => {});
		api
			.getRefs()
			.then((refs) => setCurrent(refs.find((r) => r.is_current) ?? null))
			.catch(() => setCurrent(null));
		api
			.getOp()
			.then(setOp)
			.catch(() => setOp(null));
		Promise.all([api.getStatus(), api.getStashes()])
			.then(([s, st]) => {
				const paths = new Set([...s.staged, ...s.unstaged, ...s.untracked, ...s.conflicted].map((f) => f.path));
				setCounts({ changes: paths.size, conflicts: s.conflicted.length, stashes: st.length });
			})
			.catch(() => {});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [version, repo?.root]);

	const remote = async (label: string, action: Parameters<typeof act>[0], done: string) => {
		setBusy(label);
		await act(action, done);
		setBusy(null);
	};

	if (!repo) {
		return (
			<>
				<OpenRepo onOpen={openPath} onPick={pickRepo} error={openError} />
				<DialogHost />
				<ToastHost />
			</>
		);
	}

	const branchLabel = repo.head.branch ?? repo.head.short_hash ?? 'HEAD';
	const tabBtn = (id: Tab, label: string, n?: number) => (
		<button
			type="button"
			className={cn('rounded-[5px] px-3 py-0.75', {
				'bg-active text-white': tab === id,
				'text-subtle enabled:hover:bg-border': tab !== id,
			})}
			onClick={() => setTab(id)}
		>
			{label}
			{n ? (
				<span className={cn('ml-1.25 text-[10px]', { 'text-on-selection': tab === id, 'text-faint': tab !== id })}>
					{n}
				</span>
			) : null}
		</button>
	);
	return (
		<div className="flex h-full flex-col">
			<header className="flex items-center gap-2 border-b border-border bg-panel px-2.5 py-1.5">
				<button
					type="button"
					className="rounded-sm px-1 py-0.5 font-semibold text-fg-strong hover:bg-border"
					onClick={pickRepo}
					title="Open another repository (⌘O)"
				>
					{repo.name}
				</button>
				<span
					className="flex items-center gap-1 whitespace-nowrap rounded-xl border border-control bg-bg px-2.5 py-px text-fg-strong"
					title={repo.head.branch ? 'Current branch' : 'Detached HEAD'}
				>
					<GitBranchIcon aria-hidden="true" /> {branchLabel}
				</span>
				<nav className="ml-3.5 flex gap-0.5">
					{tabBtn('branches', 'Branches')}
					{tabBtn('stashes', 'Stashes', counts.stashes)}
					{tabBtn('changes', 'Changes', counts.changes)}
				</nav>
				<div className="flex-1" />
				{busy && <span className={cn(small, 'text-muted')}>{busy}…</span>}
				<button
					type="button"
					className={button.base}
					disabled={!!busy}
					onClick={() => remote('Fetching', { type: 'Fetch' }, 'Fetched')}
				>
					<ArrowsClockwiseIcon aria-hidden="true" /> Fetch
				</button>
				<button
					type="button"
					className={button.base}
					disabled={!!busy}
					onClick={() => remote('Pulling', { type: 'Pull' }, 'Pulled')}
				>
					<ArrowDownIcon aria-hidden="true" /> Pull
					{current?.behind ? <span className="text-warn">{current.behind}</span> : null}
				</button>
				<button
					type="button"
					className={button.base}
					disabled={!!busy || !repo.head.branch}
					onClick={() => remote('Pushing', { type: 'Push', force: false }, 'Pushed')}
				>
					<ArrowUpIcon aria-hidden="true" /> Push
					{current?.ahead ? <span className="text-added">{current.ahead}</span> : null}
				</button>
				<button type="button" className={button.icon} onClick={notifyChanged} title="Refresh" aria-label="Refresh">
					<ArrowClockwiseIcon size={14} aria-hidden="true" />
				</button>
			</header>
			{op && <OpBanner op={op} conflicts={counts.conflicts} tab={tab} onShowConflicts={() => setTab('changes')} />}
			<main className="flex min-h-0 flex-1" key={repo.root}>
				{tab === 'branches' && <BranchesTab version={version} onOpenRepo={openPath} />}
				{tab === 'stashes' && <StashesTab version={version} />}
				{tab === 'changes' && <ChangesTab version={version} />}
			</main>
			{consoleOpen && <ConsoleDrawer version={version} onClose={() => setConsoleOpen(false)} />}
			<footer className={cn(small, 'flex items-center gap-3 border-t border-border bg-panel px-2.5 py-0.5')}>
				<button
					type="button"
					className={cn('rounded-[3px] px-1.5 py-px hover:bg-border hover:text-fg-strong', {
						'bg-border text-fg-strong': consoleOpen,
					})}
					onClick={() => setConsoleOpen((o) => !o)}
				>
					Console
				</button>
				<span className="text-muted">{repo.root}</span>
			</footer>
			<DialogHost />
			<ToastHost />
		</div>
	);
}
