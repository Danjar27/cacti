import { ArrowDownIcon, ArrowUpIcon } from '@phosphor-icons/react';
import type { Action } from '../bindings/Action';
import type { Branch } from '../bindings/Branch';
import type { MenuItem } from '../ui/ContextMenu';

export type Sync = (label: string, action: Action, done: string) => void | Promise<void>;

/** Pulls the checked-out branch, or fast-forwards another one from its upstream. */
export const pullAction = (b: Branch): Action =>
	b.is_current ? { type: 'Pull' } : { type: 'PullBranch', name: b.name, upstream: b.upstream ?? '' };

/**
 * Pull and push entries for a local branch's menu. Another branch can be pulled
 * (fast-forward only) without checking it out, but pushed only once checked out.
 */
export function syncItems(b: Branch, busy: boolean, onSync: Sync): MenuItem[] {
	const pullable = b.is_current || !!b.upstream;
	const pull = pullAction(b);
	return [
		{
			icon: <ArrowDownIcon aria-hidden="true" />,
			label: b.behind ? `Pull (${b.behind} behind)` : 'Pull',
			disabled: busy || !pullable,
			onClick: () => onSync('Pulling', pull, 'Pulled'),
		},
		{
			icon: <ArrowUpIcon aria-hidden="true" />,
			label: b.ahead ? `Push (${b.ahead} ahead)` : 'Push',
			disabled: busy || !b.is_current,
			onClick: () => onSync('Pushing', { type: 'Push', force: false }, 'Pushed'),
		},
		'sep',
	];
}
