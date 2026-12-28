import { PlusIcon } from '@phosphor-icons/react';
import { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import ProjectMenu, { Avatar } from './repo/ProjectMenu';
import { savedProjects, saveProjects } from './settings/startup';
import Button from './ui/Button';
import { cn } from './ui/cn';
import { DialogHost } from './ui/Dialog';
import { Nav, NavItem } from './ui/Nav';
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

/** One tab per project open at the last quit, or a single blank one. */
const startTabs = () => {
	const saved = savedProjects();
	return saved.length ? saved.map((p, i) => blank(i === 0, p)) : [blank(true)];
};

/** Project tabs. Every workspace stays mounted (hidden when inactive) so its terminal, console and view state survive switching. */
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

	const add = useCallback(() => {
		const t = blank();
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

	const setTitle = useCallback(
		(id: string, title: string | null, root: string | null) =>
			setTabs((ts) => ts.map((t) => (t.id === id ? { ...t, title, root } : t))),
		[],
	);

	return (
		<div className="flex h-full flex-col">
			{/* Left padding clears the macOS traffic lights of the overlay title bar; a browser has none. */}
			<div data-tauri-drag-region className="flex h-11 flex-none items-end gap-1 pr-4 pb-1 pl-22 in-[.browser]:pl-4">
				<ProjectMenu
					root={tabs.find((t) => t.id === active)?.root ?? null}
					onOpen={(path) => window.dispatchEvent(new CustomEvent('cacti:open', { detail: path }))}
					onPick={() => window.dispatchEvent(new Event('cacti:pick'))}
					onSettings={() => window.dispatchEvent(new Event('cacti:settings'))}
				/>
				<Nav label="Projects" onWindow>
					{tabs.map((t) => (
						<NavItem
							key={t.id}
							current={t.id === active}
							className="max-w-52"
							avatar={
								t.root ? (
									<Avatar path={t.root} className="size-5 flex-none text-caption" />
								) : (
									<span className="size-5 flex-none" />
								)
							}
							onClose={() => close(t.id)}
							closeLabel={`Close ${t.title ?? 'tab'}`}
							onClick={() => select(t.id)}
						>
							{t.title ?? 'New tab'}
						</NavItem>
					))}
				</Nav>
				<Button variant="quiet" icon aria-label="New tab" title="New tab" onClick={add}>
					<PlusIcon size={16} aria-hidden="true" />
				</Button>
			</div>
			{tabs.map((t) => (
				<div key={t.id} className={cn('min-h-0 flex-1', { hidden: t.id !== active })}>
					<Workspace
						tab={t.id}
						active={t.id === active}
						onTitle={setTitle}
						onNewTab={add}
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
