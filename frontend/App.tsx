import { FolderOpenIcon, PlusIcon } from '@phosphor-icons/react';
import { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import type { WorktreeOf } from './bindings/WorktreeOf';
import { groupTabs, moveTab } from './repo/groupTabs';
import ProjectMenu, { Avatar } from './repo/ProjectMenu';
import { useWorktreeLinks } from './repo/useWorktreeLinks';
import { savedProjects, saveProjects } from './settings/startup';
import Button from './ui/Button';
import { cn } from './ui/cn';
import { DialogHost } from './ui/Dialog';
import { Rail, RailGroup, RailItem } from './ui/Rail';
import { ToastHost } from './ui/Toast';
import Workspace from './Workspace';

type TabInfo = { id: string; title: string | null; root: string | null; restore: boolean; open: string | null };

const blank = (restore = false, open: string | null = null): TabInfo => ({
	id: crypto.randomUUID(),
	// A restored tab shows its project until it is first opened.
	title: open?.split('/').pop() ?? null,
	root: open,
	restore,
	open,
});

const folder = (path: string) => path.split('/').pop() ?? path;

/** One tab per project open at the last quit, or a single blank one. */
const startTabs = () => {
	const saved = savedProjects();
	return saved.length ? saved.map((p, i) => blank(i === 0, p)) : [blank(true)];
};

/** The rail of open projects. Every workspace stays mounted (hidden when inactive) so its terminal, console and view state survive switching. */
export default function App() {
	const [tabs, setTabs] = useState(startTabs);
	const [active, setActive] = useState(tabs[0].id);
	// Derived from state on every render, before any child effect runs. Setting it where the
	// state is created or changed drifts: StrictMode runs initializers twice and keeps one id.
	api.setActiveTab(active);

	const select = setActive;

	// ponytail: saves whatever has resolved so far; a quit within milliseconds of launch can drop a slow tab.
	useEffect(() => {
		const roots = tabs.flatMap((t) => (t.root ? [t.root] : []));
		if (roots.length) {
			saveProjects(roots);
		}
	}, [tabs]);

	const add = useCallback((path: string | null = null) => {
		const t = blank(false, path);
		setTabs((ts) => [...ts, t]);
		setActive(t.id);
	}, []);

	const close = (id: string) => {
		api.closeTab(id).catch(() => undefined);
		const i = tabs.findIndex((t) => t.id === id);
		const rest = tabs.filter((t) => t.id !== id);
		if (rest.length === 0) {
			const t = blank();
			setTabs([t]);
			setActive(t.id);
			return;
		}
		setTabs(rest);
		if (id === active) {
			select(rest[Math.min(i, rest.length - 1)].id);
		}
	};

	const roots = tabs.flatMap((t) => (t.root ? [t.root] : []));
	// Switching tabs asks again, so a branch changed in a worktree reaches its name.
	const [links, learn] = useWorktreeLinks(roots, active);
	const openWorktree = (path: string, link: WorktreeOf | null) => {
		learn({ [path]: link });
		const open = tabs.find((t) => t.root === path);
		if (open) {
			select(open.id);
		} else {
			add(path);
		}
	};
	const item = (t: TabInfo, sortId?: string) => {
		const link = links[t.root ?? ''];
		const name = t.title ?? 'New tab';
		return (
			<RailItem
				key={t.id}
				name={link ? `${name} · ${link.branch ?? 'detached'} · worktree of ${folder(link.main)}` : name}
				current={t.id === active}
				onClick={() => select(t.id)}
				onClose={() => close(t.id)}
				sortId={sortId}
			>
				{t.root ? <Avatar path={t.root} of={link?.main} /> : <FolderOpenIcon size={16} aria-hidden="true" />}
			</RailItem>
		);
	};

	const setTitle = useCallback(
		(id: string, title: string | null, root: string | null) =>
			setTabs((ts) => ts.map((t) => (t.id === id ? { ...t, title, root } : t))),
		[],
	);

	return (
		<div className="flex h-full">
			<div className="flex flex-none flex-col">
				{/* Level with each workspace's header, which holds the macOS traffic lights. */}
				<div data-tauri-drag-region className="h-(--bar-height) flex-none" />
				<Rail
					label="Projects"
					onMove={(from, to) => setTabs((ts) => moveTab(ts, links, from, to))}
					top={
						<ProjectMenu
							root={tabs.find((t) => t.id === active)?.root ?? null}
							onOpen={(path) => window.dispatchEvent(new CustomEvent('cacti:open', { detail: path }))}
							onPick={() => window.dispatchEvent(new Event('cacti:pick'))}
							onSettings={() => window.dispatchEvent(new Event('cacti:settings'))}
						/>
					}
					bottom={
						<Button variant="quiet" icon aria-label="New tab" title="New tab" onClick={() => add()}>
							<PlusIcon size={16} aria-hidden="true" />
						</Button>
					}
				>
					{groupTabs(tabs, links).map(({ key, main, tabs: members }) =>
						main ? (
							<RailGroup key={key} label={`${folder(main)} and its worktrees`} sortId={members[0].id}>
								{!members.some((t) => t.root === main) && (
									<RailItem name={`Open ${folder(main)}`} current={false} onClick={() => add(main)}>
										<Avatar path={main} className="size-8 text-body opacity-60" />
									</RailItem>
								)}
								{/* The project stays on top of its group, so dragging it moves the group. */}
								{members.map((t) => item(t, t.root === main ? undefined : t.id))}
							</RailGroup>
						) : (
							members.map((t) => item(t, t.id))
						),
					)}
				</Rail>
			</div>
			{/* In a fixed order: moving a workspace in the DOM would lose its scroll positions. */}
			{[...tabs]
				.sort((x, y) => x.id.localeCompare(y.id))
				.map((t) => (
					<div key={t.id} className={cn('min-w-0 flex-1', { hidden: t.id !== active })}>
						<Workspace
							tab={t.id}
							active={t.id === active}
							onTitle={setTitle}
							onNewTab={() => add()}
							onOpenWorktree={openWorktree}
							restore={t.restore}
							open={t.open}
						/>
					</div>
				))}
			<DialogHost />
			<ToastHost />
		</div>
	);
}
