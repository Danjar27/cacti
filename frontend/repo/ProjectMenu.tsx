import { FolderOpenIcon, GearIcon, GitForkIcon } from '@phosphor-icons/react';
import { open } from '@tauri-apps/plugin-dialog';
import { useId, useState } from 'react';
import { cleanError } from '../actions';
import * as api from '../api';
import { LANE_COLORS } from '../branches/graphPaths';
import Button from '../ui/Button';
import { cn } from '../ui/cn';
import { ask } from '../ui/Dialog';
import Logo from '../ui/Logo';
import { MenuItem, MenuSeparator, Popover } from '../ui/Popover';
import { SectionHeader } from '../ui/Section';
import { tile } from '../ui/styles';
import { toast } from '../ui/Toast';
import ForgetButton from './ForgetButton';

type Props = {
	/** The active tab's project, if it has one. */
	root: string | null;
	onOpen: (path: string) => void;
	onPick: () => void;
	onSettings: () => void;
};

/** Clicking an item closes the menu natively. */
const closes = (id: string) => ({ popoverTarget: id, popoverTargetAction: 'hide' }) as const;

const pickFolder = async (title: string) => {
	const dir = await open({ directory: true, multiple: false, title });
	return typeof dir === 'string' ? dir : null;
};

/** The logo atop the project rail: open, clone or switch to a recent project, settings. */
export default function ProjectMenu({ root, onOpen, onPick, onSettings }: Props) {
	const [recent, setRecent] = useState<string[]>([]);
	// Every open tab renders its own menu.
	const ID = useId();

	const clone = async () => {
		const url = await ask({ title: 'Clone repository', input: { label: 'Repository URL' }, ok: 'Next' });
		const parent = url && (await pickFolder('Choose the folder to clone into'));
		if (url && parent) {
			toast('Cloning…');
			await api.cloneRepo(url.value, parent).then(onOpen, (e) => toast(cleanError(e), 'error'));
		}
	};

	const project = (path: string) => (
		<MenuItem
			className="h-auto py-2 pr-12"
			icon={<Avatar path={path} />}
			onClick={() => onOpen(path)}
			title={path}
			{...closes(ID)}
		>
			<span className="block truncate">{path.split('/').pop()}</span>
			<span className="block truncate text-body text-on-neutral-variant">{path.replace(/^\/Users\/[^/]+/, '~')}</span>
		</MenuItem>
	);

	const others = recent.filter((r) => r !== root).slice(0, 3);
	return (
		<>
			<Button variant="quiet" icon tile popoverTarget={ID} title="Cacti" aria-label="Cacti menu">
				<Logo size={18} />
			</Button>
			<Popover
				id={ID}
				className="top-12 left-(--rail-width) max-h-[70vh] w-80 overflow-auto"
				onToggle={(e) => {
					if (e.newState === 'open') {
						api.recentRepos().then(setRecent, () => setRecent([]));
					}
				}}
			>
				<MenuItem
					icon={<FolderOpenIcon aria-hidden="true" />}
					trailing={<span className="text-body text-on-neutral-variant">⌘O</span>}
					onClick={onPick}
					{...closes(ID)}
				>
					Open…
				</MenuItem>
				<MenuItem icon={<GitForkIcon aria-hidden="true" />} onClick={clone} {...closes(ID)}>
					Clone repository…
				</MenuItem>
				<MenuItem icon={<GearIcon aria-hidden="true" />} onClick={onSettings} {...closes(ID)}>
					Settings…
				</MenuItem>
				{others.length > 0 && (
					<>
						<MenuSeparator />
						<SectionHeader>Recent projects</SectionHeader>
						{others.map((path) => (
							<div key={path} className="group relative">
								{project(path)}
								<ForgetButton path={path} onForgotten={setRecent} />
							</div>
						))}
					</>
				)}
			</Popover>
		</>
	);
}

/** A colored initial per project, so recent ones are told apart at a glance. A worktree (`of` its project) takes the project's color, as ink. */
export function Avatar({
	path,
	of,
	className = 'size-8 text-body',
}: {
	path: string;
	of?: string;
	className?: string;
}) {
	const words = (path.split('/').pop() ?? '').split(/[-_. ]+/).filter(Boolean);
	// Two letters for a one-word worktree, whose single initial would say little.
	const initials = (of && words.length === 1 ? [...words[0].slice(0, 2)] : words.slice(0, 2).map((w) => w[0]))
		.join('')
		.toUpperCase();
	const hash = [...(of ?? path)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
	const color = LANE_COLORS[hash % LANE_COLORS.length];
	return (
		<span
			data-tile
			className={cn('flex flex-none items-center justify-center font-bold', tile, className, {
				'text-neutral': !of,
				'bg-neutral-container': !!of,
			})}
			style={of ? { color } : { background: color }}
			aria-hidden="true"
		>
			{initials}
		</span>
	);
}
