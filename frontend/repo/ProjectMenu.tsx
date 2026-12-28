import { FolderOpenIcon, GearIcon, GitForkIcon } from '@phosphor-icons/react';
import { getVersion } from '@tauri-apps/api/app';
import { open } from '@tauri-apps/plugin-dialog';
import { useEffect, useId, useState } from 'react';
import { cleanError } from '../actions';
import * as api from '../api';
import { LANE_COLORS } from '../branches/graphPaths';
import { cn } from '../ui/cn';
import { ask } from '../ui/Dialog';
import Logo from '../ui/Logo';
import { sectionHeader } from '../ui/styles';
import { toast } from '../ui/Toast';
import ForgetButton from './ForgetButton';

type Props = {
	/** The active tab's project, if it has one. */
	root: string | null;
	onOpen: (path: string) => void;
	onPick: () => void;
	onSettings: () => void;
};

const item = 'flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-on-neutral/10';
/** Clicking an item closes the menu natively. */
const closes = (id: string) => ({ popoverTarget: id, popoverTargetAction: 'hide' }) as const;

const pickFolder = async (title: string) => {
	const dir = await open({ directory: true, multiple: false, title });
	return typeof dir === 'string' ? dir : null;
};

/** The logo in the tab strip: open, clone or switch project, settings, version. */
export default function ProjectMenu({ root, onOpen, onPick, onSettings }: Props) {
	const [recent, setRecent] = useState<string[]>([]);
	// Every open tab renders its own menu.
	const ID = useId();
	const [version, setVersion] = useState('dev');
	useEffect(() => {
		getVersion().then(setVersion, () => undefined);
	}, []);

	const clone = async () => {
		const url = await ask({ title: 'Clone repository', input: { label: 'Repository URL' }, ok: 'Next' });
		const parent = url && (await pickFolder('Choose the folder to clone into'));
		if (url && parent) {
			toast('Cloning…');
			await api.cloneRepo(url.value, parent).then(onOpen, (e) => toast(cleanError(e), 'error'));
		}
	};

	const project = (path: string) => (
		<button
			type="button"
			key={path}
			className={cn(item, 'pr-12')}
			onClick={() => onOpen(path)}
			title={path}
			{...closes(ID)}
		>
			<Avatar path={path} />
			<span className="min-w-0">
				<span className="block truncate text-on-neutral">{path.split('/').pop()}</span>
				<span className="block truncate text-body text-on-neutral-variant">{path.replace(/^\/Users\/[^/]+/, '~')}</span>
			</span>
		</button>
	);

	const others = recent.filter((r) => r !== root);
	return (
		<>
			<button
				type="button"
				className="mr-2 flex size-8 flex-none items-center justify-center rounded-md text-on-neutral hover:bg-on-neutral/5"
				popoverTarget={ID}
				title="Cacti"
				aria-label="Cacti menu"
			>
				<Logo size={18} />
			</button>
			{/* No display utility here: it would override the popover's hidden state. */}
			<div
				id={ID}
				popover="auto"
				className="inset-auto top-11 left-22 in-[.browser]:left-3 m-0 max-h-[70vh] w-80 overflow-auto rounded-lg border border-outline bg-neutral-container-high p-2 text-on-neutral shadow-popover"
				onToggle={(e) => {
					if (e.newState === 'open') {
						api.recentRepos().then(setRecent, () => setRecent([]));
					}
				}}
			>
				<button type="button" className={item} onClick={onPick} {...closes(ID)}>
					<FolderOpenIcon aria-hidden="true" /> Open…
					<span className="ml-auto text-body text-on-neutral-variant">⌘O</span>
				</button>
				<button type="button" className={item} onClick={clone} {...closes(ID)}>
					<GitForkIcon aria-hidden="true" /> Clone repository…
				</button>
				<button type="button" className={item} onClick={onSettings} {...closes(ID)}>
					<GearIcon aria-hidden="true" /> Settings…
				</button>
				{others.length > 0 && (
					<>
						<div className={cn(sectionHeader, 'mt-1 border-t border-outline px-2 pt-2')}>Recent projects</div>
						{others.map((path) => (
							<div key={path} className="group relative">
								{project(path)}
								<ForgetButton path={path} onForgotten={setRecent} />
							</div>
						))}
					</>
				)}
				<div className="mt-1 px-2 pt-2 pb-1 text-body text-on-neutral-variant">Cacti {version}</div>
			</div>
		</>
	);
}

/** A colored initial per project, so recent ones are told apart at a glance. */
export function Avatar({ path, className = 'size-8 text-body' }: { path: string; className?: string }) {
	const initials = (path.split('/').pop() ?? '')
		.split(/[-_. ]+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0].toUpperCase())
		.join('');
	const hash = [...path].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
	return (
		<span
			className={cn('flex flex-none items-center justify-center rounded-md font-semibold text-neutral', className)}
			style={{ background: LANE_COLORS[hash % LANE_COLORS.length] }}
			aria-hidden="true"
		>
			{initials}
		</span>
	);
}
