import { CaretDownIcon, FolderOpenIcon, GitForkIcon, PlusIcon } from '@phosphor-icons/react';
import { open } from '@tauri-apps/plugin-dialog';
import { useState } from 'react';
import { cleanError } from '../actions';
import * as api from '../api';
import { LANE_COLORS } from '../branches/graphPaths';
import { cn } from '../ui/cn';
import { ask } from '../ui/Dialog';
import { sectionHeader } from '../ui/styles';
import { toast } from '../ui/Toast';
import ForgetButton from './ForgetButton';

type Props = { root: string; name: string; onOpen: (path: string) => void; onPick: () => void };

const ID = 'project-menu';
const item = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-active';
/** Clicking an item closes the menu natively. */
const closes = { popoverTarget: ID, popoverTargetAction: 'hide' } as const;

const pickFolder = async (title: string) => {
	const dir = await open({ directory: true, multiple: false, title });
	return typeof dir === 'string' ? dir : null;
};

/** The project name in the header: create, open or clone a repository, or switch to a recent one. */
export default function ProjectMenu({ root, name, onOpen, onPick }: Props) {
	const [recent, setRecent] = useState<string[]>([]);

	const create = async () => {
		const dir = await pickFolder('Choose a folder for the new project');
		if (dir) {
			await api.initRepo(dir).then(
				() => onOpen(dir),
				(e) => toast(cleanError(e), 'error'),
			);
		}
	};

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
			className={cn(item, 'pr-10')}
			onClick={() => onOpen(path)}
			title={path}
			{...closes}
		>
			<Avatar path={path} />
			<span className="min-w-0">
				<span className="block truncate text-fg-strong">{path.split('/').pop()}</span>
				<span className="block truncate text-sm text-muted">{path.replace(/^\/Users\/[^/]+/, '~')}</span>
			</span>
		</button>
	);

	const others = recent.filter((r) => r !== root);
	return (
		<>
			<button
				type="button"
				className="flex h-8.5 items-center gap-1.5 rounded-lg px-3 text-lg font-semibold text-fg-strong hover:bg-row-hover"
				popoverTarget={ID}
				title="Switch project"
			>
				{name}
				<CaretDownIcon className="text-muted" size={12} aria-hidden="true" />
			</button>
			{/* No display utility here: it would override the popover's hidden state. */}
			<div
				id={ID}
				popover="auto"
				className="inset-auto top-12 left-22 m-0 max-h-[70vh] w-80 overflow-auto rounded-xl border border-border-strong bg-control p-1.5 text-fg shadow-popover in-[.browser]:left-3"
				onToggle={(e) => {
					if (e.newState === 'open') {
						api.recentRepos().then(setRecent, () => setRecent([]));
					}
				}}
			>
				<button type="button" className={item} onClick={create} {...closes}>
					<PlusIcon aria-hidden="true" /> New project…
				</button>
				<button type="button" className={item} onClick={onPick} {...closes}>
					<FolderOpenIcon aria-hidden="true" /> Open…<span className="ml-auto text-sm text-muted">⌘O</span>
				</button>
				<button type="button" className={item} onClick={clone} {...closes}>
					<GitForkIcon aria-hidden="true" /> Clone repository…
				</button>
				<div className={cn(sectionHeader, 'mt-1 border-t border-border-strong px-2.5 pt-2.5')}>Open project</div>
				{project(root)}
				{others.length > 0 && (
					<>
						<div className={cn(sectionHeader, 'mt-1 border-t border-border-strong px-2.5 pt-2.5')}>Recent projects</div>
						{others.map((path) => (
							<div key={path} className="group relative">
								{project(path)}
								<ForgetButton path={path} onForgotten={setRecent} />
							</div>
						))}
					</>
				)}
			</div>
		</>
	);
}

/** A colored initial per project, so recent ones are told apart at a glance. */
function Avatar({ path }: { path: string }) {
	const initials = (path.split('/').pop() ?? '')
		.split(/[-_. ]+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0].toUpperCase())
		.join('');
	const hash = [...path].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
	return (
		<span
			className="flex size-7 flex-none items-center justify-center rounded-md text-sm font-semibold text-bg"
			style={{ background: LANE_COLORS[hash % LANE_COLORS.length] }}
			aria-hidden="true"
		>
			{initials}
		</span>
	);
}
