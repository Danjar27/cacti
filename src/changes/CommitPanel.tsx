import { useState } from 'react';
import { act, attempt } from '../actions';
import * as api from '../api';
import { cn } from '../ui/cn';
import { confirmDanger } from '../ui/Dialog';
import { button, field, mono, small } from '../ui/styles';
import { toast } from '../ui/Toast';

type Props = { staged: number; branch: string | null };

/** Commit message and the commit / commit-and-push buttons. */
export default function CommitPanel({ staged, branch }: Props) {
	const [message, setMessage] = useState('');
	const [amend, setAmend] = useState(false);
	const [busy, setBusy] = useState(false);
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
			// An amended commit may already be pushed, so pushing it always needs a lease-checked force.
			const rewritesPushed = amend;
			if (
				push &&
				rewritesPushed &&
				!(await confirmDanger(
					'Force push',
					'Amending rewrites the last commit. Force-push it (with lease)?',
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

	return (
		<div className="flex max-h-[60%] flex-none flex-col border-t border-border">
			<label className="flex items-center gap-2 px-4 pt-3.5 pb-2 font-medium">
				<input type="checkbox" checked={amend} onChange={(e) => onAmend(e.target.checked)} /> Amend last commit
			</label>
			<textarea
				className={cn(field, mono, 'mx-3 h-24 flex-none resize-none select-text border-border bg-editor py-2.5')}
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
		</div>
	);
}
