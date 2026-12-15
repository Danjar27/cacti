import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useCallback, useState } from 'react';
import * as api from './api';
import ProjectMenu, { Avatar } from './repo/ProjectMenu';
import { cn } from './ui/cn';
import { DialogHost } from './ui/Dialog';
import { button } from './ui/styles';
import { ToastHost } from './ui/Toast';
import Workspace from './Workspace';

type TabInfo = { id: string; title: string | null; root: string | null; restore: boolean };

const blank = (restore = false): TabInfo => ({ id: crypto.randomUUID(), title: null, root: null, restore });

/** Project tabs. Every workspace stays mounted (hidden when inactive) so its terminal, console and view state survive switching. */
export default function App() {
	const [tabs, setTabs] = useState(() => [blank(true)]);
	const [active, setActive] = useState(tabs[0].id);
	// Derived from state on every render, before any child effect runs. Setting it where the
	// state is created or changed drifts: StrictMode runs initializers twice and keeps one id.
	api.setActiveTab(active);

	const select = setActive;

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
			<div data-tauri-drag-region className="flex h-11 flex-none items-end gap-1 pr-3 pb-1 pl-22 in-[.browser]:pl-3">
				<ProjectMenu
					root={tabs.find((t) => t.id === active)?.root ?? null}
					onOpen={(path) => window.dispatchEvent(new CustomEvent('cacti:open', { detail: path }))}
					onPick={() => window.dispatchEvent(new Event('cacti:pick'))}
					onSettings={() => window.dispatchEvent(new Event('cacti:settings'))}
				/>
				{tabs.map((t) => (
					<div
						key={t.id}
						className={cn('group flex h-8 max-w-52 items-center rounded-lg text-sm font-medium', {
							'bg-control text-fg-strong': t.id === active,
							'text-subtle hover:bg-row-hover hover:text-fg-strong': t.id !== active,
						})}
					>
						<button
							type="button"
							className="flex min-w-0 flex-1 items-center gap-2 py-1 pr-1 pl-2"
							onClick={() => select(t.id)}
						>
							{t.root && <Avatar path={t.root} className="size-5 text-xs" />}
							<span className="truncate">{t.title ?? 'New tab'}</span>
						</button>
						<button
							type="button"
							className="mr-1.5 flex size-5 items-center justify-center rounded-md text-muted hover:bg-active hover:text-fg-strong"
							aria-label={`Close ${t.title ?? 'tab'}`}
							onClick={() => close(t.id)}
						>
							<XIcon size={12} aria-hidden="true" />
						</button>
					</div>
				))}
				<button type="button" className={button.icon} aria-label="New tab" title="New tab" onClick={add}>
					<PlusIcon size={16} aria-hidden="true" />
				</button>
			</div>
			{tabs.map((t) => (
				<div key={t.id} className={cn('min-h-0 flex-1', { hidden: t.id !== active })}>
					<Workspace tab={t.id} active={t.id === active} onTitle={setTitle} onNewTab={add} restore={t.restore} />
				</div>
			))}
			<DialogHost />
			<ToastHost />
		</div>
	);
}
