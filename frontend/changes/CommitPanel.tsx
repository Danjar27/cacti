import { useState } from 'react';
import { act, attempt } from '../actions';
import * as api from '../api';
import Checkbox from '../ui/Checkbox';
import { cn } from '../ui/cn';
import { confirmDanger } from '../ui/Dialog';
import { button, field, mono, small } from '../ui/styles';
import { toast } from '../ui/Toast';

type Props = {
	/** How many files are checked for this commit. */
	selected: number;
	/** Brings the index in line with the checked files; false if that failed. */
	prepare: () => Promise<boolean>;
	branch: string | null;
};

/** Commit message and the commit / commit-and-push buttons. */
export default function CommitPanel({ selected, prepare, branch }: Props) {
	const [message, setMessage] = useState('');
	const [amend, setAmend] = useState(false);
	const [busy, setBusy] = useState(false);
	const nothingSelected = selected === 0;

	const doCommit = async (push: boolean) => {
		if (!message.trim()) {
			return toast('Write a commit message first', 'error');
		}
		setBusy(true);
		if (!(await prepare())) {
			setBusy(false);
			return;
		}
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
		<div className="flex max-h-[60%] flex-none flex-col border-t border-outline-variant">
			<label className="flex items-center gap-2 px-4 pt-4 pb-2 font-medium">
				<Checkbox checked={amend} onChange={(e) => onAmend(e.target.checked)} /> Amend last commit
			</label>
			<textarea
				className={cn(
					field,
					mono,
					'mx-4 h-24 flex-none resize-none select-text border-outline-variant bg-neutral-container py-2',
				)}
				placeholder={nothingSelected && !amend ? 'Select changes to commit' : 'Commit message'}
				value={message}
				onChange={(e) => setMessage(e.target.value)}
				onKeyDown={(e) => {
					if (e.metaKey && e.key === 'Enter') {
						doCommit(e.shiftKey);
					}
				}}
			/>
			<div className="flex flex-wrap items-center gap-2 px-4 py-2">
				<button
					type="button"
					className={button.primary}
					disabled={busy || (nothingSelected && !amend)}
					onClick={() => doCommit(false)}
					title="⌘⏎"
				>
					{amend ? 'Amend' : 'Commit'}
				</button>
				<button
					type="button"
					className={button.base}
					disabled={busy || (nothingSelected && !amend) || !branch}
					onClick={() => doCommit(true)}
					title="⇧⌘⏎"
				>
					{amend ? 'Amend and Push' : 'Commit and Push'}
				</button>
				<span className={cn(small, 'text-on-neutral-variant')}>{selected} selected</span>
			</div>
		</div>
	);
}
