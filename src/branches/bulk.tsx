import { ArrowDownIcon, TrashIcon } from '@phosphor-icons/react';
import { cleanError, notifyChanged } from '../actions';
import * as api from '../api';
import type { Action } from '../bindings/Action';
import type { Branch } from '../bindings/Branch';
import type { MenuItem } from '../ui/ContextMenu';
import { confirmDanger } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { pullAction, type Sync } from './SyncActions';

const deleteAction = (b: Branch, force: boolean): Action => {
	if (b.kind === 'Tag') {
		return { type: 'DeleteTag', name: b.name };
	}
	if (b.kind === 'RemoteBranch') {
		return { type: 'DeleteRemoteBranch', name: b.name };
	}
	return { type: 'DeleteBranch', name: b.name, force };
};

/** Deletes each branch in turn; local ones git refuses as unmerged are returned, other failures are messages. */
async function deleteEach(bs: Branch[]) {
	const unmerged: Branch[] = [];
	const failed: string[] = [];
	let done = 0;
	for (const b of bs) {
		try {
			await api.runAction(deleteAction(b, false));
			done++;
		} catch (e) {
			if (String(e).includes('not fully merged')) {
				unmerged.push(b);
			} else {
				failed.push(cleanError(e));
			}
		}
	}
	return { done, unmerged, failed };
}

async function deleteMany(bs: Branch[]) {
	const remote = bs.some((b) => b.kind === 'RemoteBranch') ? ' Remote branches are deleted on the remote too.' : '';
	const names = bs.map((b) => b.name).join(', ');
	if (!(await confirmDanger('Delete branches', `Delete ${bs.length} branches (${names})?${remote}`))) {
		return;
	}
	const { done, unmerged, failed } = await deleteEach(bs);
	if (done) {
		toast(`Deleted ${done} ${done === 1 ? 'branch' : 'branches'}`);
	}
	if (failed.length) {
		toast(failed.join('\n'), 'error');
	}
	notifyChanged();
	const list = unmerged.map((b) => b.name).join(', ');
	if (
		unmerged.length &&
		(await confirmDanger(
			'Branches not merged',
			`${list} have commits that aren't merged anywhere. Delete them anyway?`,
			'Force delete',
		))
	) {
		for (const b of unmerged) {
			await api.runAction(deleteAction(b, true)).catch((e) => toast(cleanError(e), 'error'));
		}
		notifyChanged();
	}
}

/** Menu for several branches picked at once: update the local ones, delete any that aren't checked out. */
export function bulkMenu(bs: Branch[], busy: boolean, onSync: Sync): MenuItem[] {
	const pullable = bs.filter((b) => b.kind === 'LocalBranch' && (b.is_current || b.upstream));
	const deletable = bs.filter((b) => !b.is_current);
	return [
		{
			icon: <ArrowDownIcon aria-hidden="true" />,
			label: `Update ${pullable.length} branches`,
			disabled: busy || pullable.length === 0,
			onClick: async () => {
				for (const b of pullable) {
					await onSync('Pulling', pullAction(b), `Pulled ${b.name}`);
				}
			},
		},
		'sep',
		{
			icon: <TrashIcon aria-hidden="true" />,
			label: `Delete ${deletable.length} branches`,
			disabled: deletable.length === 0,
			onClick: () => deleteMany(deletable),
		},
	];
}
