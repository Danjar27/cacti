import { useState } from 'react';
import { act, attempt } from '../actions';
import * as api from '../api';
import type { Commit } from '../bindings/Commit';
import RebaseDialog from '../branches/RebaseDialog';
import { ask, confirmDanger } from '../ui/Dialog';
import { toast } from '../ui/Toast';

type Props = { width: number; staged: number; unpushed: Commit[]; branch: string | null };

/** Commit message, commit/push buttons and the unpushed commits. */
export default function CommitPanel({ width, staged, unpushed, branch }: Props) {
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
		const d = await api.getCommitDetails('HEAD');
		const r = await ask({
			title: 'Reword last commit',
			input: { label: 'Message', value: d.message, multiline: true },
			ok: 'Reword',
		});
		if (r) {
			await attempt(() => api.rewordHead(r.value), 'Commit reworded');
		}
	};

	return (
		<>
			<div className="col commit-col" style={{ width }}>
				<label className="check commit-amend">
					<input type="checkbox" checked={amend} onChange={(e) => onAmend(e.target.checked)} /> Amend last commit
				</label>
				<textarea
					className="commit-msg mono"
					placeholder={nothingStaged && !amend ? 'Stage changes to commit' : 'Commit message'}
					value={message}
					onChange={(e) => setMessage(e.target.value)}
					onKeyDown={(e) => {
						if (e.metaKey && e.key === 'Enter') {
							doCommit(e.shiftKey);
						}
					}}
				/>
				<div className="commit-buttons">
					<button
						type="button"
						className="btn pri"
						disabled={busy || (nothingStaged && !amend)}
						onClick={() => doCommit(false)}
						title="⌘⏎"
					>
						{amend ? 'Amend' : 'Commit'}
					</button>
					<button
						type="button"
						className="btn"
						disabled={busy || (nothingStaged && !amend) || !branch}
						onClick={() => doCommit(true)}
						title="⇧⌘⏎"
					>
						{amend ? 'Amend and Push' : 'Commit and Push'}
					</button>
					<span className="muted small">{staged} staged</span>
				</div>
				<div className="sec">
					Unpushed <span>{unpushed.length}</span>
				</div>
				<div className="scroll">
					{unpushed.map((c, i) => (
						<div key={c.hash} className="unpushed">
							<div className="unpushed-subject" title={c.subject}>
								{c.subject}
							</div>
							<div className="unpushed-actions">
								<span className="mono muted">{c.hash.slice(0, 8)}</span>
								{i === 0 && (
									<button
										type="button"
										className="link"
										onClick={() => act({ type: 'UndoCommit' }, 'Commit undone; its changes are staged')}
									>
										Undo
									</button>
								)}
								<button type="button" className="link" onClick={() => reword(c, i === 0)}>
									Reword
								</button>
								{i === 0 && (
									<button type="button" className="link" onClick={() => onAmend(true)}>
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
