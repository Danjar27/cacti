import { ArrowDownIcon, ArrowsClockwiseIcon, ArrowUpIcon } from '@phosphor-icons/react';
import type { Action } from '../bindings/Action';
import type { Branch } from '../bindings/Branch';
import { cn } from '../ui/cn';
import { count } from '../ui/styles';

export type Sync = (label: string, action: Action, done: string) => void;

const btn = 'flex h-8 flex-1 items-center justify-center gap-1.5 rounded-sm px-2 enabled:hover:bg-active';

/** Fetch, pull and push atop a branch's menu. Git pulls and pushes the checked-out branch, so only its menu offers them. */
export default function SyncActions({ branch, busy, onSync }: { branch: Branch; busy: boolean; onSync: Sync }) {
	const elsewhere = branch.is_current ? undefined : `Check out ${branch.name} to pull or push it`;
	return (
		<div className="mb-1 flex gap-1 border-b border-border-strong pb-1">
			<button
				type="button"
				className={btn}
				disabled={busy}
				onClick={() => onSync('Fetching', { type: 'Fetch' }, 'Fetched')}
			>
				<ArrowsClockwiseIcon aria-hidden="true" /> Fetch
			</button>
			<button
				type="button"
				className={btn}
				title={elsewhere}
				disabled={busy || !branch.is_current}
				onClick={() => onSync('Pulling', { type: 'Pull' }, 'Pulled')}
			>
				<ArrowDownIcon aria-hidden="true" /> Pull
				{branch.is_current && branch.behind ? (
					<span className={cn(count, 'bg-warn-tint text-warn')}>{branch.behind}</span>
				) : null}
			</button>
			<button
				type="button"
				className={btn}
				title={elsewhere}
				disabled={busy || !branch.is_current}
				onClick={() => onSync('Pushing', { type: 'Push', force: false }, 'Pushed')}
			>
				<ArrowUpIcon aria-hidden="true" /> Push
				{branch.is_current && branch.ahead ? (
					<span className={cn(count, 'bg-added-tint text-added')}>{branch.ahead}</span>
				) : null}
			</button>
		</div>
	);
}
