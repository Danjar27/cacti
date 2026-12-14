import {
	ArrowCircleUpIcon,
	CaretRightIcon,
	GitBranchIcon,
	TerminalIcon,
	TerminalWindowIcon,
} from '@phosphor-icons/react';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { useEffect, useState } from 'react';
import { cn } from '../ui/cn';
import { ask } from '../ui/Dialog';
import { toast } from '../ui/Toast';

type Props = {
	root: string;
	branch: string;
	detached: boolean;
	changes: number;
	panel: 'console' | 'terminal' | null;
	onToggle: (panel: 'console' | 'terminal') => void;
};

const PANELS = [
	{ id: 'terminal', label: 'Terminal', Icon: TerminalIcon },
	{ id: 'console', label: 'Console', Icon: TerminalWindowIcon },
] as const;
const pill = 'flex h-6.5 items-center whitespace-nowrap rounded-full bg-control px-3 text-sm font-medium';

/** Bottom bar: where the repository is, the current branch and the console toggle. */
export default function StatusBar({ root, branch, detached, changes, panel, onToggle }: Props) {
	const parts = root.split('/').filter(Boolean).slice(-3);
	return (
		<footer className="flex h-12 flex-none items-center gap-3 px-3">
			<div className="flex min-w-0 items-center gap-1.5 overflow-hidden" title={root}>
				{parts.map((part, i) => (
					<div key={parts.slice(0, i + 1).join('/')} className="flex min-w-0 items-center gap-1.5">
						{i > 0 && <CaretRightIcon className="flex-none text-dim" size={11} aria-hidden="true" />}
						<span
							className={cn('block max-w-48 truncate text-sm font-medium', {
								'text-fg-strong': i === parts.length - 1,
								'text-muted': i < parts.length - 1,
							})}
						>
							{part}
						</span>
					</div>
				))}
			</div>
			<div className="flex-1" />
			<span
				className="flex items-center gap-1.5 text-sm text-subtle"
				title={detached ? 'Detached HEAD' : 'Current branch'}
			>
				<GitBranchIcon size={14} aria-hidden="true" />
				{branch}
				{changes > 0 && <span className="text-muted">· {changes} changed</span>}
			</span>
			{PANELS.map(({ id, label, Icon }) => (
				<button
					key={id}
					type="button"
					className={cn(pill, 'gap-1.5 text-fg-strong hover:bg-active', {
						'bg-accent-tint text-accent hover:bg-selection': panel === id,
					})}
					onClick={() => onToggle(id)}
				>
					<Icon size={14} aria-hidden="true" /> {label}
				</button>
			))}
			<UpdateButton />
		</footer>
	);
}

/** Checks for a new release on launch and on click; installs it and restarts when confirmed. */
function UpdateButton() {
	const [update, setUpdate] = useState<Update | null>(null);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		// ponytail: silent check on launch only; a click reports errors. Poll if the app stays open for days.
		check().then(setUpdate, () => {});
	}, []);

	async function run() {
		setBusy(true);
		try {
			const next = update ?? (await check());
			setUpdate(next);
			if (!next) {
				toast('Cacti is up to date');
				return;
			}
			const ok = await ask({
				title: `Update to v${next.version}?`,
				message: `You have v${next.currentVersion}. Cacti restarts once the update is installed.`,
				ok: 'Update',
			});
			if (ok) {
				await next.downloadAndInstall();
				await relaunch();
			}
		} catch (e) {
			toast(`Update failed: ${e}`, 'error');
		} finally {
			setBusy(false);
		}
	}

	const label = update ? `Update to v${update.version}` : 'Check for updates';
	return (
		<button
			type="button"
			className={cn(
				'flex size-6.5 items-center justify-center rounded-full bg-control text-fg-strong hover:bg-active',
				{
					'bg-accent-tint text-accent hover:bg-selection': !!update,
					'animate-pulse': busy,
				},
			)}
			onClick={run}
			disabled={busy}
			title={label}
			aria-label={label}
		>
			<ArrowCircleUpIcon size={16} aria-hidden="true" />
		</button>
	);
}
