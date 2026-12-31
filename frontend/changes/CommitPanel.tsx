import { useState } from 'react';
import { act, attempt } from '../actions';
import * as api from '../api';
import Button from '../ui/Button';
import Checkbox from '../ui/Checkbox';
import { cn } from '../ui/cn';
import { confirmDanger } from '../ui/Dialog';
import { TextArea } from '../ui/Field';
import { small } from '../ui/styles';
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
		<div className="flex max-h-[60%] flex-none flex-col gap-2 p-2">
			<label className="flex items-center gap-2 px-4 font-medium">
				<Checkbox checked={amend} onChange={(e) => onAmend(e.target.checked)} /> Amend last commit
			</label>
			<TextArea
				className="h-32 flex-none select-text"
				placeholder={nothingSelected && !amend ? 'Select changes to commit' : 'Commit message'}
				value={message}
				onChange={(e) => setMessage(e.target.value)}
				onKeyDown={(e) => {
					if (e.metaKey && e.key === 'Enter') {
						doCommit(e.shiftKey);
					}
				}}
			/>
			<div className="flex flex-wrap items-center gap-2">
				<Button
					variant="primary"
					disabled={busy || (nothingSelected && !amend)}
					onClick={() => doCommit(false)}
					title="⌘⏎"
				>
					{amend ? 'Amend' : 'Commit'}
				</Button>
				<Button disabled={busy || (nothingSelected && !amend) || !branch} onClick={() => doCommit(true)} title="⇧⌘⏎">
					{amend ? 'Amend and Push' : 'Commit and Push'}
				</Button>
				<span className={cn(small, 'text-on-neutral-variant')}>{selected} selected</span>
			</div>
		</div>
	);
}
