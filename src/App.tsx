import {
	ArrowClockwiseIcon,
	ArrowDownIcon,
	ArrowsClockwiseIcon,
	ArrowUpIcon,
	GitBranchIcon,
	GitDiffIcon,
	StackIcon,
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
import StatusBar from './repo/StatusBar';
import StashesTab from './stashes/StashesTab';
import { cn } from './ui/cn';
import { DialogHost } from './ui/Dialog';
import { button, count } from './ui/styles';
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
	const tabBtn = (id: Tab, label: string, Icon: typeof GitBranchIcon, n?: number) => (
		<button
			type="button"
			className={cn('flex h-8.5 items-center gap-2 rounded-lg px-3.5 font-medium', {
				'bg-control text-fg-strong': tab === id,
				'text-subtle hover:bg-row-hover hover:text-fg-strong': tab !== id,
			})}
			onClick={() => setTab(id)}
		>
			<Icon size={15} aria-hidden="true" />
			{label}
			{n ? <span className={cn(count, { 'bg-accent-tint text-accent': tab === id })}>{n}</span> : null}
		</button>
	);
	return (
		<div className="flex h-full flex-col gap-0">
			{/* Left padding clears the macOS traffic lights of the overlay title bar. */}
			<header data-tauri-drag-region className="flex h-14 flex-none items-center gap-1.5 pr-3 pl-22">
				<button
					type="button"
					className="h-8.5 rounded-lg px-3 text-lg font-semibold text-fg-strong hover:bg-row-hover"
					onClick={pickRepo}
					title="Open another repository (⌘O)"
				>
					{repo.name}
				</button>
				<nav className="ml-2 flex gap-1">
					{tabBtn('branches', 'Branches', GitBranchIcon)}
					{tabBtn('stashes', 'Stashes', StackIcon, counts.stashes)}
					{tabBtn('changes', 'Changes', GitDiffIcon, counts.changes)}
				</nav>
				<div data-tauri-drag-region className="h-full flex-1" />
				{busy && <span className="mr-1 text-sm text-muted">{busy}…</span>}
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
					{current?.behind ? <span className={cn(count, 'bg-warn-tint text-warn')}>{current.behind}</span> : null}
				</button>
				<button
					type="button"
					className={button.base}
					disabled={!!busy || !repo.head.branch}
					onClick={() => remote('Pushing', { type: 'Push', force: false }, 'Pushed')}
				>
					<ArrowUpIcon aria-hidden="true" /> Push
					{current?.ahead ? <span className={cn(count, 'bg-added-tint text-added')}>{current.ahead}</span> : null}
				</button>
				<button type="button" className={button.icon} onClick={notifyChanged} title="Refresh" aria-label="Refresh">
					<ArrowClockwiseIcon size={16} aria-hidden="true" />
				</button>
			</header>
			{op && <OpBanner op={op} conflicts={counts.conflicts} tab={tab} onShowConflicts={() => setTab('changes')} />}
			<main className="flex min-h-0 flex-1" key={repo.root}>
				{tab === 'branches' && <BranchesTab version={version} onOpenRepo={openPath} />}
				{tab === 'stashes' && <StashesTab version={version} />}
				{tab === 'changes' && <ChangesTab version={version} />}
			</main>
			{consoleOpen && <ConsoleDrawer version={version} onClose={() => setConsoleOpen(false)} />}
			<StatusBar
				root={repo.root}
				branch={branchLabel}
				detached={!repo.head.branch}
				changes={counts.changes}
				consoleOpen={consoleOpen}
				onToggleConsole={() => setConsoleOpen((o) => !o)}
			/>
			<DialogHost />
			<ToastHost />
		</div>
	);
}
