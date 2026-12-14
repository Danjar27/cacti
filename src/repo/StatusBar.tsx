import { CaretRightIcon, GitBranchIcon, TerminalIcon, TerminalWindowIcon } from '@phosphor-icons/react';
import { type Bindings, prettyCombo } from '../hotkeys';
import { cn } from '../ui/cn';
import { keyHint } from '../ui/styles';
import UpdateButton from './UpdateButton';

type Props = {
	root: string;
	branch: string;
	detached: boolean;
	changes: number;
	panel: 'console' | 'terminal' | null;
	onToggle: (panel: 'console' | 'terminal') => void;
	/** The shortcuts to show next to the buttons, while ⌥ is held. */
	hints: Bindings | null;
};

const PANELS = [
	{ id: 'terminal', label: 'Terminal', Icon: TerminalIcon },
	{ id: 'console', label: 'Console', Icon: TerminalWindowIcon },
] as const;
const pill = 'relative flex h-6.5 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium';

/** Bottom bar: where the repository is, the current branch and the console toggle. */
export default function StatusBar({ root, branch, detached, changes, panel, onToggle, hints }: Props) {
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
			<span
				className="flex items-center gap-1.5 text-sm text-subtle"
				title={detached ? 'Detached HEAD' : 'Current branch'}
			>
				<GitBranchIcon size={14} aria-hidden="true" />
				{branch}
				{changes > 0 && <span className="text-muted">· {changes} changed</span>}
			</span>
			<div className="flex-1" />
			<UpdateButton />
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
					{hints && <span className={keyHint}>{prettyCombo(hints[id])}</span>}
				</button>
			))}
		</footer>
	);
}
