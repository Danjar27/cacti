import { act, cleanError, notifyChanged } from '../actions';
import * as api from '../api';
import type { Branch } from '../bindings/Branch';
import type { LogRow } from '../bindings/LogRow';
import type { Worktree } from '../bindings/Worktree';
import type { MenuItem } from '../ui/ContextMenu';
import { ask, confirmDanger } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { rewordCommit } from './reword';

const askName = (title: string, value = '', label = 'Name') =>
	ask({ title, input: { label, value }, ok: 'Create' }).then((r) => r?.value ?? null);

export async function newBranch(start: string, startLabel: string) {
	const r = await ask({
		title: `New branch from ${startLabel}`,
		input: { label: 'Branch name', placeholder: 'feature/…' },
		checkbox: { label: 'Check out the new branch', value: true },
		ok: 'Create',
	});
	if (r) {
		await act({ type: 'CreateBranch', name: r.value, start, checkout: r.checked }, `Created ${r.value}`);
	}
}

export async function newWorktree(root: string, branch: string | null, start?: string) {
	const repoDir = root.replace(/\/[^/]+$/, '');
	const repoName = root.split('/').pop();
	let name = branch;
	let isNew = false;
	if (!name) {
		const from = start ? ` from ${start.slice(0, 8)}` : '';
		name = await askName(`New worktree${from}`, '', 'New branch name');
		if (!name) {
			return;
		}
		isNew = true;
	}
	const path = await ask({
		title: `New worktree for ${name}`,
		input: { label: 'Folder', value: `${repoDir}/${repoName}-${name.replace(/\//g, '-')}` },
		ok: 'Create',
	});
	if (!path) {
		return;
	}
	if (isNew && start) {
		await act({ type: 'CreateBranch', name, start, checkout: false });
		isNew = false;
	}
	await act(
		{ type: 'WorktreeAdd', path: path.value, branch: name, new_branch: isNew },
		`Worktree created at ${path.value}`,
	);
}

export function branchMenu(
	b: Branch,
	current: Branch | undefined,
	root: string,
	isolation: { on: boolean; toggle: () => void },
): MenuItem[] {
	const cur = current?.name ?? 'HEAD';
	if (b.kind === 'Tag') {
		return [
			{ label: `New branch from '${b.name}'…`, onClick: () => newBranch(b.target, b.name) },
			'sep',
			{
				label: 'Delete tag',
				onClick: async () =>
					(await confirmDanger('Delete tag', `Delete tag ${b.name}?`)) && act({ type: 'DeleteTag', name: b.name }),
			},
		];
	}
	const remote = b.kind === 'RemoteBranch';
	const items: MenuItem[] = [
		{ label: isolation.on ? 'Show all branches in log' : 'Show only this branch in log', onClick: isolation.toggle },
		'sep',
		{
			label: 'Checkout',
			disabled: b.is_current,
			onClick: () =>
				act(
					remote ? { type: 'CheckoutRemote', name: b.name } : { type: 'Checkout', name: b.name },
					`Checked out ${b.name}`,
				),
		},
		{ label: `New branch from '${b.name}'…`, onClick: () => newBranch(b.name, b.name) },
	];
	if (!remote) {
		items.push({
			label: `New worktree from '${b.name}'…`,
			disabled: b.is_current,
			onClick: () => newWorktree(root, b.name),
		});
	}
	items.push(
		'sep',
		{
			label: `Merge '${b.name}' into '${cur}'`,
			disabled: b.is_current,
			onClick: () => act({ type: 'Merge', name: b.name }, `Merged ${b.name}`),
		},
		{
			label: `Rebase '${cur}' onto '${b.name}'`,
			disabled: b.is_current,
			onClick: () => act({ type: 'Rebase', onto: b.name }, `Rebased onto ${b.name}`),
		},
		'sep',
	);
	if (remote) {
		items.push({
			label: 'Delete remote branch',
			onClick: async () =>
				(await confirmDanger('Delete remote branch', `Delete ${b.name} on the remote? Others lose access to it.`)) &&
				act({ type: 'DeleteRemoteBranch', name: b.name }, `Deleted ${b.name}`),
		});
	} else {
		items.push(
			{
				label: 'Rename…',
				onClick: async () => {
					const r = await ask({ title: `Rename ${b.name}`, input: { label: 'New name', value: b.name }, ok: 'Rename' });
					if (r && r.value !== b.name) {
						await act({ type: 'RenameBranch', old: b.name, new: r.value });
					}
				},
			},
			{
				label: 'Delete',
				disabled: b.is_current,
				onClick: async () => {
					if (!(await confirmDanger('Delete branch', `Delete local branch ${b.name}?`))) {
						return;
					}
					try {
						await api.runAction({ type: 'DeleteBranch', name: b.name, force: false });
						toast(`Deleted ${b.name}`);
						return notifyChanged();
					} catch (e) {
						if (!String(e).includes('not fully merged')) {
							return toast(cleanError(e), 'error');
						}
					}
					if (
						await confirmDanger(
							'Branch not merged',
							`${b.name} has commits that aren't merged anywhere. Delete it anyway?`,
							'Force delete',
						)
					) {
						await act({ type: 'DeleteBranch', name: b.name, force: true }, `Deleted ${b.name}`);
					}
				},
			},
		);
	}
	return items;
}

export function commitMenu(
	r: LogRow,
	current: Branch | undefined,
	root: string,
	onRebase: (hash: string) => void,
): MenuItem[] {
	const h = r.commit.hash;
	const short = h.slice(0, 8);
	const cur = current?.name ?? 'HEAD';
	const reset = (mode: 'Soft' | 'Mixed' | 'Hard') => async () => {
		if (
			mode === 'Hard' &&
			!(await confirmDanger('Hard reset', `Reset ${cur} to ${short} and discard all uncommitted changes?`, 'Reset'))
		) {
			return;
		}
		await act({ type: 'Reset', hash: h, mode }, `${cur} reset to ${short}`);
	};
	return [
		{ label: 'Copy revision number', onClick: () => navigator.clipboard.writeText(h) },
		'sep',
		{ label: 'Checkout revision', onClick: () => act({ type: 'CheckoutCommit', hash: h }, `Checked out ${short}`) },
		{ label: 'New branch here…', onClick: () => newBranch(h, short) },
		{ label: 'New worktree here…', onClick: () => newWorktree(root, null, h) },
		{
			label: 'New tag here…',
			onClick: async () => {
				const name = await askName(`New tag on ${short}`, '', 'Tag name');
				if (name) {
					await act({ type: 'CreateTag', name, hash: h }, `Tagged ${name}`);
				}
			},
		},
		'sep',
		{
			label: `Cherry-pick onto '${cur}'`,
			onClick: () => act({ type: 'CherryPick', hash: h }, `Cherry-picked ${short}`),
		},
		{ label: 'Reword commit…', disabled: !current, onClick: () => rewordCommit(h) },
		{ label: 'Revert commit', onClick: () => act({ type: 'Revert', hash: h }, `Reverted ${short}`) },
		'sep',
		{ label: `Reset '${cur}' here (soft: keep changes staged)`, onClick: reset('Soft') },
		{ label: `Reset '${cur}' here (mixed: keep changes unstaged)`, onClick: reset('Mixed') },
		{ label: `Reset '${cur}' here (hard: discard changes)`, onClick: reset('Hard') },
		'sep',
		{ label: 'Interactively rebase from here…', disabled: !current, onClick: () => onRebase(h) },
	];
}

export function worktreeMenu(w: Worktree, onOpen: (path: string) => void): MenuItem[] {
	return [
		{ label: 'Open in Cacti', onClick: () => onOpen(w.path) },
		{ label: 'Copy path', onClick: () => navigator.clipboard.writeText(w.path) },
		'sep',
		{
			label: 'Remove worktree…',
			onClick: async () => {
				if (
					!(await confirmDanger(
						'Remove worktree',
						`Remove the worktree at ${w.path}? The folder is deleted; the branch stays.`,
						'Remove',
					))
				) {
					return;
				}
				const ok = await act({ type: 'WorktreeRemove', path: w.path, force: false }, 'Worktree removed');
				if (
					!ok &&
					(await confirmDanger(
						'Worktree has changes',
						'It has uncommitted changes. Remove it anyway and lose them?',
						'Force remove',
					))
				) {
					await act({ type: 'WorktreeRemove', path: w.path, force: true }, 'Worktree removed');
				}
			},
		},
		{ label: 'Prune stale worktrees', onClick: () => act({ type: 'WorktreePrune' }, 'Pruned') },
	];
}
