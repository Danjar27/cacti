import {
	ArrowClockwiseIcon,
	FilesIcon,
	GearIcon,
	GitBranchIcon,
	GitDiffIcon,
	MagnifyingGlassIcon,
	StackIcon,
} from '@phosphor-icons/react';
import { open } from '@tauri-apps/plugin-dialog';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { act, cleanError } from './actions';
import * as api from './api';
import type { RepoInfo } from './bindings/RepoInfo';
import type { RepoOp } from './bindings/RepoOp';
import type { WorktreeOf } from './bindings/WorktreeOf';
import BranchesTab from './branches/BranchesTab';
import ChangesTab from './changes/ChangesTab';
import ConsoleDrawer from './console/ConsoleDrawer';
import FilesTab from './files/FilesTab';
import { capture, comboOf, HOTKEYS, type HotkeyAction, prettyCombo, useBindings, useHintKeyHeld } from './hotkeys';
import OpBanner from './repo/OpBanner';
import OpenIn from './repo/OpenIn';
import OpenRepo from './repo/OpenRepo';
import StatusBar from './repo/StatusBar';
import SearchHost from './search/SearchHost';
import { useGoto } from './search/useGoto';
import { Checkout } from './selection/Selection';
import SettingsDialog, { type Section } from './settings/SettingsDialog';
import { restoreEnabled } from './settings/startup';
import StashesTab from './stashes/StashesTab';
import TerminalDrawer from './terminal/TerminalDrawer';
import Button from './ui/Button';
import { ask } from './ui/Dialog';
import { Nav, NavItem } from './ui/Nav';
import Splitter from './ui/Splitter';
import { keyHint } from './ui/styles';
import { toast } from './ui/Toast';
import { useOnChange } from './useOnChange';
import { useReveal } from './useReveal';

export type Tab = 'branches' | 'files' | 'changes' | 'stashes';
/** In header order: ⌘1 opens the first. */
const TABS: Tab[] = ['branches', 'files', 'changes', 'stashes'];

type Props = {
	tab: string;
	active: boolean;
	/** The tab's label: the project name, or null before one is open. */
	onTitle: (tab: string, title: string | null, root: string | null) => void;
	onNewTab: () => void;
	onOpenWorktree: (path: string, link: WorktreeOf | null) => void;
	/** Only the first tab reopens the last project; a new tab starts at the project picker. */
	restore: boolean;
	/** A project to open on mount, from the last session. */
	open: string | null;
};

/** One project. The shell keeps every workspace mounted, so a hidden tab keeps its panels, terminal and scroll. */
export default function Workspace({
	tab: tabId,
	active,
	onTitle,
	onNewTab,
	onOpenWorktree,
	restore,
	open: reopen,
}: Props) {
	const [repo, setRepo] = useState<RepoInfo | null>(null);
	const [tab, setTab] = useState<Tab>('branches');
	const [readingFile, setReadingFile] = useState<string | null>(null);
	// One bottom panel at a time.
	const [panel, setPanel] = useState<'console' | 'terminal' | null>(null);
	// The terminal mounts on first use and then stays alive while hidden.
	const [terminalStarted, setTerminalStarted] = useState(false);
	const [settingsAt, setSettingsAt] = useState<Section | null>(null);
	const [bindings, setBindings] = useBindings();
	const hints = useHintKeyHeld();
	useEffect(() => {
		// A tab waiting to reopen its project keeps the title App gave it.
		if (repo) {
			onTitle(tabId, repo.name, repo.root);
		}
	}, [repo, onTitle, tabId]);
	// Whatever changed while the tab was hidden is stale.
	useEffect(() => {
		if (active) {
			setVersion((v) => v + 1);
		}
	}, [active]);
	const [openError, setOpenError] = useState<string | null>(null);
	// Bumped whenever the repository may have changed; every view reloads on it.
	const [version, setVersion] = useState(0);
	const [logBranch, setLogBranch] = useState<string | null>(null);
	const commit = useReveal(() => setTab('branches'));
	const { jump, clearJump, go } = useGoto(active, setTab, setLogBranch, commit.show);
	const [busy, setBusy] = useState<string | null>(null);

	// Refresh also fetches from every remote and prunes branches deleted there. Offline, the views still reload.
	const refresh = useCallback(async () => {
		setVersion((v) => v + 1);
		setBusy('Fetching');
		await act({ type: 'Fetch' });
		setBusy(null);
	}, []);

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
				onNewTab();
			} else if (action === 'openRepo') {
				pickRepo();
			} else if (action === 'refresh') {
				refresh();
			} else if (action === 'history' || action === 'search' || action === 'closeFile') {
				window.dispatchEvent(new Event(`cacti:${action}`));
			} else {
				togglePanel(action);
			}
		},
		[pickRepo, togglePanel, onNewTab, refresh],
	);

	// Only the active tab may call the backend, which routes by the active tab: a hidden tab
	// opening its project would land on the visible one. So a restored tab waits to be shown.
	const started = useRef(false);
	useEffect(() => {
		if (!active || started.current || (!restore && !reopen)) {
			return;
		}
		started.current = true;
		// An explicit path wins, then the saved project; with the option on, the last one used.
		(restore ? api.startupPath() : Promise.resolve(null))
			.then((p) => p ?? reopen ?? (restore && restoreEnabled() ? api.recentRepos().then((r) => r[0]) : null))
			.then((p) => {
				if (p) {
					openPath(p);
				}
			});
	}, [openPath, restore, reopen, active]);

	useRailMenu(active, openPath, pickRepo, setSettingsAt);

	useEffect(() => {
		if (!active) {
			return;
		}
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
	}, [runHotkey, bindings, active]);

	const settingsDialog = settingsAt && (
		<SettingsDialog
			bindings={bindings}
			onChange={setBindings}
			onClose={() => setSettingsAt(null)}
			project={repo}
			initial={settingsAt}
		/>
	);
	const { counts, op } = useHeader(repo?.root, version, setRepo);
	const remote = async (label: string, action: Parameters<typeof act>[0], done: string) => {
		setBusy(label);
		await act(action, done);
		setBusy(null);
	};

	if (!repo) {
		return (
			<>
				<OpenRepo onOpen={openPath} onPick={pickRepo} error={openError} />
				{settingsDialog}
			</>
		);
	}

	const branchLabel = repo.head.branch ?? repo.head.short_hash ?? 'HEAD';
	const tabItem = (id: Tab, label: string, Icon: typeof GitBranchIcon, n?: number) => (
		<Hinted hint={hints && `⌘${TABS.indexOf(id) + 1}`}>
			<NavItem
				current={tab === id}
				icon={<Icon size={15} aria-hidden="true" />}
				count={n || undefined}
				title={`${label} (⌘${TABS.indexOf(id) + 1})`}
				onClick={() => setTab(id)}
			>
				{label}
			</NavItem>
		</Hinted>
	);
	return (
		<div className="flex h-full flex-col gap-0">
			<Header busy={busy}>
				<Nav label="Views" onWindow>
					{tabItem('branches', 'Branches', GitBranchIcon)}
					{tabItem('files', 'Files', FilesIcon)}
					{tabItem('changes', 'Changes', GitDiffIcon, counts.changes)}
					{tabItem('stashes', 'Stashes', StackIcon, counts.stashes)}
				</Nav>
				<div data-tauri-drag-region className="flex h-full items-center justify-end gap-2">
					<Hinted hint={hints && prettyCombo(bindings.search)}>
						<Button
							variant="quiet"
							icon
							title="Search this project"
							aria-label="Search this project"
							onClick={() => runHotkey('search')}
						>
							<MagnifyingGlassIcon size={16} aria-hidden="true" />
						</Button>
					</Hinted>
					<Hinted hint={hints && prettyCombo(bindings.refresh)}>
						<Button variant="quiet" icon title="Refresh" aria-label="Refresh" onClick={refresh}>
							<ArrowClockwiseIcon size={16} aria-hidden="true" />
						</Button>
					</Hinted>
					<Button variant="quiet" icon title="Settings" aria-label="Settings" onClick={() => setSettingsAt('general')}>
						<GearIcon size={16} aria-hidden="true" />
					</Button>
					<OpenIn file={readingFile} />
				</div>
			</Header>
			{op && <OpBanner op={op} conflicts={counts.conflicts} tab={tab} onShowConflicts={() => setTab('changes')} />}
			<Checkout value={repo}>
				<main className="flex min-h-0 flex-1" key={repo.root}>
					{tab === 'branches' && (
						<BranchesTab
							version={version}
							onOpenWorktree={onOpenWorktree}
							syncing={!!busy}
							onSync={remote}
							logBranch={logBranch}
							setLogBranch={setLogBranch}
							reveal={commit.reveal}
							onRevealed={commit.clear}
						/>
					)}
					{tab === 'files' && (
						<FilesTab onShowCommit={commit.show} jump={jump} onJumped={clearJump} onFile={setReadingFile} />
					)}
					{tab === 'stashes' && <StashesTab version={version} />}
					{tab === 'changes' && <ChangesTab version={version} />}
				</main>
			</Checkout>
			<BottomPanels
				tab={tabId}
				root={repo.root}
				version={version}
				showConsole={panel === 'console' && active}
				terminal={terminalStarted ? panel === 'terminal' && active : null}
				onClose={() => setPanel(null)}
			/>
			<StatusBar
				root={repo.root}
				branch={branchLabel}
				detached={!repo.head.branch}
				changes={counts.changes}
				panel={panel}
				onToggle={togglePanel}
				hints={hints ? bindings : null}
			/>
			<SearchHost root={repo.root} active={active} go={go} />
			{settingsDialog}
		</div>
	);
}

/** The console and terminal under the views, which share a draggable height. */
function BottomPanels({
	tab,
	root,
	version,
	showConsole,
	terminal,
	onClose,
}: {
	tab: string;
	root: string;
	version: number;
	showConsole: boolean;
	/** Whether the terminal shows; null before its first use. */
	terminal: boolean | null;
	onClose: () => void;
}) {
	const [height, setHeight] = useState(220);
	// Always leaves the views above some room.
	const resize = (dy: number) => setHeight((h) => Math.max(120, Math.min(window.innerHeight - 240, h - dy)));
	return (
		<>
			{(showConsole || terminal) && <Splitter horizontal onResize={resize} />}
			{showConsole && <ConsoleDrawer version={version} height={height} onClose={onClose} />}
			{terminal !== null && (
				<TerminalDrawer key={`terminal-${root}`} tab={tab} visible={terminal} height={height} onClose={onClose} />
			)}
		</>
	);
}

/** The rail's menu acts on the active project. */
function useRailMenu(
	active: boolean,
	openPath: (path: string) => void,
	pickRepo: () => void,
	showSettings: (section: Section) => void,
) {
	useEffect(() => {
		if (!active) {
			return;
		}
		const open = (e: Event) => openPath((e as CustomEvent<string>).detail);
		const pick = () => pickRepo();
		const settings = (e: Event) => showSettings((e as CustomEvent<Section | undefined>).detail ?? 'general');
		window.addEventListener('cacti:open', open);
		window.addEventListener('cacti:pick', pick);
		window.addEventListener('cacti:settings', settings);
		return () => {
			window.removeEventListener('cacti:open', open);
			window.removeEventListener('cacti:pick', pick);
			window.removeEventListener('cacti:settings', settings);
		};
	}, [active, openPath, pickRepo, showSettings]);
}

/** A control with its shortcut pinned on its corner while ⌥ is held. */
function Hinted({ hint, children }: { hint: string | false; children: ReactNode }) {
	return (
		<div className="relative flex">
			{children}
			{hint && <span className={keyHint}>{hint}</span>}
		</div>
	);
}

/** The window's top bar. It reaches back over the project rail, so its middle is the window's and its left end clears the traffic lights. */
function Header({ busy, children }: { busy: string | null; children: ReactNode }) {
	return (
		<header
			data-tauri-drag-region
			className="-ml-(--rail-width) grid h-(--bar-height) flex-none grid-cols-[1fr_auto_1fr] items-center gap-2 px-2"
		>
			<div data-tauri-drag-region className="flex h-full min-w-0 items-center pl-20 text-body text-on-neutral-variant">
				{busy && <span className="truncate">{busy}…</span>}
			</div>
			{children}
		</header>
	);
}

function useHeader(root: string | undefined, version: number, setRepo: (info: RepoInfo) => void) {
	const [op, setOp] = useState<RepoOp | null>(null);
	const [counts, setCounts] = useState({ changes: 0, conflicts: 0, stashes: 0 });
	// Header state: counts, in-progress operation.
	useOnChange(`${root} ${version}`, () => {
		if (!root) {
			return;
		}
		let live = true;
		api
			.getRepoInfo()
			.then((info) => {
				if (live) {
					setRepo(info);
				}
			})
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
		return () => {
			live = false;
		};
	});

	return { counts, op };
}
