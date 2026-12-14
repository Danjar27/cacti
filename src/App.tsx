import { ArrowClockwiseIcon, FilesIcon, GitBranchIcon, GitDiffIcon, StackIcon } from '@phosphor-icons/react';
import { open } from '@tauri-apps/plugin-dialog';
import { useCallback, useEffect, useState } from 'react';
import { act, cleanError } from './actions';
import * as api from './api';
import type { RepoInfo } from './bindings/RepoInfo';
import type { RepoOp } from './bindings/RepoOp';
import BranchesTab from './branches/BranchesTab';
import ChangesTab from './changes/ChangesTab';
import ConsoleDrawer from './console/ConsoleDrawer';
import FilesTab from './files/FilesTab';
import { capture, comboOf, HOTKEYS, type HotkeyAction, prettyCombo, useBindings, useHintKeyHeld } from './hotkeys';
import OpBanner from './repo/OpBanner';
import OpenIn from './repo/OpenIn';
import OpenRepo from './repo/OpenRepo';
import ProjectMenu from './repo/ProjectMenu';
import StatusBar from './repo/StatusBar';
import SettingsDialog from './settings/SettingsDialog';
import StashesTab from './stashes/StashesTab';
import TerminalDrawer from './terminal/TerminalDrawer';
import { cn } from './ui/cn';
import { ask, DialogHost } from './ui/Dialog';
import { button, count, keyHint } from './ui/styles';
import { ToastHost, toast } from './ui/Toast';

export type Tab = 'branches' | 'files' | 'stashes' | 'changes';
/** In header order: ⌘1 opens the first. */
const TABS: Tab[] = ['branches', 'files', 'stashes', 'changes'];

export default function App() {
	const [repo, setRepo] = useState<RepoInfo | null>(null);
	const [tab, setTab] = useState<Tab>('branches');
	// One bottom panel at a time.
	const [panel, setPanel] = useState<'console' | 'terminal' | null>(null);
	// The terminal mounts on first use and then stays alive while hidden.
	const [terminalStarted, setTerminalStarted] = useState(false);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [bindings, setBindings] = useBindings();
	const hints = useHintKeyHeld();
	const [openError, setOpenError] = useState<string | null>(null);
	// Bumped whenever the repository may have changed; every view reloads on it.
	const [version, setVersion] = useState(0);
	const [counts, setCounts] = useState({ changes: 0, conflicts: 0, stashes: 0 });
	// Lifted here so the log's branch filter survives switching tabs.
	const [logBranch, setLogBranch] = useState<string | null>(null);
	const [op, setOp] = useState<RepoOp | null>(null);
	const [busy, setBusy] = useState<string | null>(null);

	const togglePanel = useCallback((p: 'console' | 'terminal') => {
		if (p === 'terminal') {
			setTerminalStarted(true);
		}
		setPanel((cur) => (cur === p ? null : p));
	}, []);

	// Resolves to the error text, or null once the repository is open.
	const openPath = useCallback(async (path: string) => {
		try {
			setRepo(await api.openRepo(path));
			setOpenError(null);
			setLogBranch(null);
			setVersion((v) => v + 1);
			return null;
		} catch (e) {
			setOpenError(String(e));
			return String(e);
		}
	}, []);

	// A folder that isn't a repository yet becomes a new one, once the user agrees.
	const pickRepo = useCallback(async () => {
		const dir = await open({ directory: true, multiple: false, title: 'Open project' });
		if (typeof dir !== 'string') {
			return;
		}
		const error = await openPath(dir);
		if (!error?.includes('Not a Git repository')) {
			return;
		}
		const create = await ask({
			title: 'Create a new project?',
			message: `${dir} is not a Git repository yet. Initialize one here?`,
			ok: 'Create',
		});
		if (create) {
			await api.initRepo(dir).then(
				() => openPath(dir),
				(e) => toast(cleanError(e), 'error'),
			);
		}
	}, [openPath]);

	const runHotkey = useCallback(
		(action: HotkeyAction) => {
			if (action === 'newWindow') {
				api.newWindow().catch(() => undefined);
			} else if (action === 'openRepo') {
				pickRepo();
			} else if (action === 'refresh') {
				setVersion((v) => v + 1);
			} else {
				togglePanel(action);
			}
		},
		[pickRepo, togglePanel],
	);

	useEffect(() => {
		// An explicit path wins; otherwise reopen the last project.
		api
			.startupPath()
			.then((p) => p ?? api.recentRepos().then((r) => r[0]))
			.then((p) => {
				if (p) {
					openPath(p);
				}
			});
	}, [openPath]);

	useEffect(() => {
		const changed = () => setVersion((v) => v + 1);
		const onKey = (e: KeyboardEvent) => {
			// Shortcuts being recorded in Settings must not fire.
			if (capture.active) {
				return;
			}
			const action = HOTKEYS.find((h) => bindings[h.id] === comboOf(e))?.id;
			if (action) {
				e.preventDefault();
				e.stopPropagation();
				runHotkey(action);
				return;
			}
			const next = TABS[Number(e.key) - 1];
			if (e.metaKey && next) {
				e.preventDefault();
				setTab(next);
			}
		};
		window.addEventListener('cacti:changed', changed);
		window.addEventListener('focus', changed);
		// Capture phase: the terminal swallows keys before they bubble.
		window.addEventListener('keydown', onKey, true);
		return () => {
			window.removeEventListener('cacti:changed', changed);
			window.removeEventListener('focus', changed);
			window.removeEventListener('keydown', onKey, true);
		};
	}, [runHotkey, bindings]);

	// Header state: counts, in-progress operation.
	useEffect(() => {
		if (!repo) {
			return;
		}
		api
			.getRepoInfo()
			.then(setRepo)
			.catch(() => {});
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
			className={cn('relative flex h-8.5 items-center gap-2 rounded-lg px-3.5 font-medium', {
				'bg-control text-fg-strong': tab === id,
				'text-subtle hover:bg-row-hover hover:text-fg-strong': tab !== id,
			})}
			onClick={() => setTab(id)}
			title={`${label} (⌘${TABS.indexOf(id) + 1})`}
		>
			<Icon size={15} aria-hidden="true" />
			{label}
			{hints && <span className={keyHint}>⌘{TABS.indexOf(id) + 1}</span>}
			{n ? <span className={cn(count, { 'bg-accent-tint text-accent': tab === id })}>{n}</span> : null}
		</button>
	);
	return (
		<div className="flex h-full flex-col gap-0">
			{/* Left padding clears the macOS traffic lights of the overlay title bar; a browser has none. */}
			<header data-tauri-drag-region className="flex h-14 flex-none items-center gap-1.5 pr-3 pl-22 in-[.browser]:pl-3">
				<ProjectMenu
					root={repo.root}
					name={repo.name}
					onOpen={openPath}
					onPick={pickRepo}
					onSettings={() => setSettingsOpen(true)}
				/>
				<nav className="ml-2 flex gap-1">
					{tabBtn('branches', 'Branches', GitBranchIcon)}
					{tabBtn('files', 'Files', FilesIcon)}
					{tabBtn('stashes', 'Stashes', StackIcon, counts.stashes)}
					{tabBtn('changes', 'Changes', GitDiffIcon, counts.changes)}
				</nav>
				<div data-tauri-drag-region className="h-full flex-1" />
				{busy && <span className="mr-1 text-sm text-muted">{busy}…</span>}
				<button
					type="button"
					className={cn(button.icon, 'relative')}
					title="Refresh"
					aria-label="Refresh"
					onClick={() => setVersion((v) => v + 1)}
				>
					<ArrowClockwiseIcon size={16} aria-hidden="true" />
					{hints && <span className={keyHint}>{prettyCombo(bindings.refresh)}</span>}
				</button>
				<OpenIn />
			</header>
			{op && <OpBanner op={op} conflicts={counts.conflicts} tab={tab} onShowConflicts={() => setTab('changes')} />}
			<main className="flex min-h-0 flex-1" key={repo.root}>
				{tab === 'branches' && (
					<BranchesTab
						version={version}
						onOpenRepo={openPath}
						syncing={!!busy}
						onSync={remote}
						logBranch={logBranch}
						setLogBranch={setLogBranch}
					/>
				)}
				{tab === 'files' && <FilesTab />}
				{tab === 'stashes' && <StashesTab version={version} />}
				{tab === 'changes' && <ChangesTab version={version} />}
			</main>
			{panel === 'console' && <ConsoleDrawer version={version} onClose={() => setPanel(null)} />}
			{terminalStarted && (
				<TerminalDrawer key={`terminal-${repo.root}`} visible={panel === 'terminal'} onClose={() => setPanel(null)} />
			)}
			<StatusBar
				root={repo.root}
				branch={branchLabel}
				detached={!repo.head.branch}
				changes={counts.changes}
				panel={panel}
				onToggle={togglePanel}
				hints={hints ? bindings : null}
			/>
			{settingsOpen && (
				<SettingsDialog bindings={bindings} onChange={setBindings} onClose={() => setSettingsOpen(false)} />
			)}
			<DialogHost />
			<ToastHost />
		</div>
	);
}
