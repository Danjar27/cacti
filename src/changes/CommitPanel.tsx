import { useState } from 'react';
import { act, attempt } from '../actions';
import * as api from '../api';
import type { Commit } from '../bindings/Commit';
import RebaseDialog from '../branches/RebaseDialog';
import { rewordCommit } from '../branches/reword';
import { cn } from '../ui/cn';
import { confirmDanger } from '../ui/Dialog';
import { button, count, field, list, mono, sectionHeader, small } from '../ui/styles';
import { toast } from '../ui/Toast';

const link = 'font-medium text-accent hover:underline';

type Props = { staged: number; unpushed: Commit[]; branch: string | null };

/** Commit message, commit/push buttons and the unpushed commits. */
export default function CommitPanel({ staged, unpushed, branch }: Props) {
	const [message, setMessage] = useState('');
	const [amend, setAmend] = useState(false);
	const [busy, setBusy] = useState(false);
	const [rebaseFrom, setRebaseFrom] = useState<string | null>(null);
	const nothingStaged = staged === 0;

	const doCommit = async (push: boolean) => {
		if (!message.trim()) {
			return toast('Write a commit message first', 'error');
		}
		setBusy(true);
		const ok = await attempt(() => api.commit(message, amend), amend ? 'Commit amended' : 'Committed');
		if (ok) {
			setMessage('');
			setAmend(false);
			const rewritesPushed = amend && unpushed.length === 0;
			if (
				push &&
				rewritesPushed &&
				!(await confirmDanger(
					'Force push',
					'The amended commit was already pushed. Force-push it (with lease)?',
					'Force push',
				))
			) {
				setBusy(false);
				return;
			}
			if (push) {
				await act({ type: 'Push', force: rewritesPushed }, 'Pushed');
			}
		}
		setBusy(false);
	};

	const onAmend = async (on: boolean) => {
		setAmend(on);
		if (on && !message.trim()) {
			try {
				setMessage((await api.getCommitDetails('HEAD')).message);
			} catch {
				/* no HEAD yet */
			}
		}
	};

	const reword = async (c: Commit, isHead: boolean) => {
		if (!isHead) {
			return setRebaseFrom(c.hash);
		}
		await rewordCommit(c.hash);
	};

	return (
		<>
			<div className="flex max-h-[60%] flex-none flex-col border-t border-border">
				<label className="flex items-center gap-2 px-4 pt-3.5 pb-2 font-medium">
					<input type="checkbox" checked={amend} onChange={(e) => onAmend(e.target.checked)} /> Amend last commit
				</label>
				<textarea
					className={cn(field, mono, 'mx-3 h-24 flex-none resize-y select-text border-border bg-editor py-2.5')}
					placeholder={nothingStaged && !amend ? 'Stage changes to commit' : 'Commit message'}
					value={message}
					onChange={(e) => setMessage(e.target.value)}
					onKeyDown={(e) => {
						if (e.metaKey && e.key === 'Enter') {
							doCommit(e.shiftKey);
						}
					}}
				/>
				<div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
					<button
						type="button"
						className={button.primary}
						disabled={busy || (nothingStaged && !amend)}
						onClick={() => doCommit(false)}
						title="⌘⏎"
					>
						{amend ? 'Amend' : 'Commit'}
					</button>
					<button
						type="button"
						className={button.base}
						disabled={busy || (nothingStaged && !amend) || !branch}
						onClick={() => doCommit(true)}
						title="⇧⌘⏎"
					>
						{amend ? 'Amend and Push' : 'Commit and Push'}
					</button>
					<span className={cn(small, 'text-muted')}>{staged} staged</span>
				</div>
				<div className={cn(sectionHeader, 'px-4')}>
					Unpushed <span className={count}>{unpushed.length}</span>
				</div>
				<div className={list}>
					{unpushed.map((c, i) => (
						<div key={c.hash} className="rounded-lg px-2 py-1.5 hover:bg-row-hover">
							<div className="truncate text-fg-strong" title={c.subject}>
								{c.subject}
							</div>
							<div className="flex gap-3 text-sm">
								<span className={cn(mono, 'text-muted')}>{c.hash.slice(0, 8)}</span>
								{i === 0 && (
									<button
										type="button"
										className={link}
										onClick={() => act({ type: 'UndoCommit' }, 'Commit undone; its changes are staged')}
									>
										Undo
									</button>
								)}
								<button type="button" className={link} onClick={() => reword(c, i === 0)}>
									Reword
								</button>
								{i === 0 && (
									<button type="button" className={link} onClick={() => onAmend(true)}>
										Amend
									</button>
								)}
							</div>
						</div>
					))}
				</div>
			</div>
			{rebaseFrom && <RebaseDialog from={rebaseFrom} branch={branch ?? 'HEAD'} onClose={() => setRebaseFrom(null)} />}
		</>
	);
}
