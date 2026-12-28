import { DotsSixVerticalIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { attempt } from '../actions';
import * as api from '../api';
import type { Commit } from '../bindings/Commit';
import type { RebaseAction } from '../bindings/RebaseAction';
import Button from '../ui/Button';
import { cn } from '../ui/cn';
import { TextArea } from '../ui/Field';
import Modal from '../ui/Modal';
import { quiet, Row, RowList } from '../ui/Row';
import Select from '../ui/Select';
import { mono } from '../ui/styles';
import Tag from '../ui/Tag';

const ACTIONS: RebaseAction[] = ['Pick', 'Reword', 'Edit', 'Squash', 'Fixup', 'Drop'];
const HINT: Record<RebaseAction, string> = {
	Pick: 'keep',
	Reword: 'keep, change message',
	Edit: 'stop here to amend',
	Squash: 'meld into previous, keep both messages',
	Fixup: 'meld into previous, drop this message',
	Drop: 'remove',
};

type Line = { commit: Commit; action: RebaseAction; message: string };

function invalidReason(firstKept: Line | undefined, rows: Line[] | null) {
	if (firstKept?.action === 'Squash' || firstKept?.action === 'Fixup') {
		return "The oldest kept commit can't be squashed or fixed up.";
	}
	if (rows?.some((r) => r.action === 'Reword' && !r.message.trim())) {
		return 'Reworded commits need a message.';
	}
	return null;
}

/** Interactive rebase editor: newest at the top, like the log. Drag rows to reorder. */
export default function RebaseDialog({ from, branch, onClose }: { from: string; branch: string; onClose: () => void }) {
	const [rows, setRows] = useState<Line[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [drag, setDrag] = useState<number | null>(null);
	const [running, setRunning] = useState(false);
	const [original, setOriginal] = useState<string[]>([]);

	useEffect(() => {
		api.rebasePlan(from).then(
			(plan) => {
				const newestFirst = plan.reverse();
				setOriginal(newestFirst.map((c) => c.hash));
				setRows(newestFirst.map((commit) => ({ commit, action: 'Pick', message: commit.subject })));
			},
			(e) => setError(String(e)),
		);
	}, [from]);

	const update = (i: number, patch: Partial<Line>) =>
		setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...patch } : r)));
	// Reword edits the whole message, so load the body the first time it is chosen.
	const setAction = (i: number, action: RebaseAction) => {
		update(i, { action });
		const r = rows![i];
		if (action === 'Reword' && r.message === r.commit.subject) {
			api.getCommitDetails(r.commit.hash).then(
				(d) =>
					setRows((rs) =>
						rs!.map((x) =>
							x.commit.hash === r.commit.hash && x.message === x.commit.subject
								? { ...x, message: d.message.trimEnd() }
								: x,
						),
					),
				() => {},
			);
		}
	};
	const move = (from: number, to: number) =>
		setRows((rs) => {
			const next = rs!.slice();
			const [it] = next.splice(from, 1);
			next.splice(to, 0, it);
			return next;
		});

	const oldestFirst = rows ? rows.slice().reverse() : [];
	const firstKept = oldestFirst.find((r) => r.action !== 'Drop');
	const invalid = invalidReason(firstKept, rows);
	const changed = rows?.some((r, i) => r.action !== 'Pick' || r.commit.hash !== original[i]);

	const start = async () => {
		setRunning(true);
		const steps = oldestFirst.map((r) => ({
			action: r.action,
			hash: r.commit.hash,
			message: r.action === 'Reword' ? r.message : null,
		}));
		await attempt(() => api.rebaseStart(from, steps), 'Rebase finished');
		setRunning(false);
		onClose(); // if git stopped (conflict or `edit`), the in-progress banner takes over
	};

	return (
		<Modal label={`Interactive rebase of ${branch}`} onClose={onClose} className="w-190 gap-4 p-6">
			<div className="text-title text-on-neutral">Interactive rebase of {branch}</div>
			<p className="text-on-neutral-variant">Newest on top. Drag to reorder; pick what happens to each commit.</p>
			{error && <p className="text-error">{error}</p>}
			{!rows && !error && <div className="p-6 text-center text-on-neutral-variant">Loading…</div>}
			<RowList className="max-h-[55vh] p-0">
				{rows?.map((r, i) => (
					<Row
						key={r.commit.hash}
						as="div"
						className={cn({ 'opacity-70': drag === i })}
						draggable
						onDragStart={() => setDrag(i)}
						onDragOver={(e) => {
							e.preventDefault();
							if (drag !== null && drag !== i) {
								move(drag, i);
								setDrag(i);
							}
						}}
						onDragEnd={() => setDrag(null)}
					>
						<DotsSixVerticalIcon
							className="flex-none cursor-grab text-on-neutral-variant"
							size={14}
							aria-hidden="true"
						/>
						<span title={HINT[r.action]} className="flex-none">
							<Select
								label="Rebase action"
								className="w-28 flex-none"
								value={r.action}
								options={ACTIONS.map((a) => ({ value: a, label: a.toLowerCase() }))}
								onChange={(v) => setAction(i, v as RebaseAction)}
							/>
						</span>
						<Tag tone="neutral">
							<span className={mono}>{r.commit.hash.slice(0, 8)}</span>
						</Tag>
						{r.action === 'Reword' ? (
							<TextArea
								className="min-w-0 flex-1 resize-y"
								rows={Math.min(6, r.message.split('\n').length)}
								value={r.message}
								onChange={(e) => update(i, { message: e.target.value })}
							/>
						) : (
							<span
								className={cn('min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap', {
									'text-on-neutral-variant line-through': r.action === 'Drop',
								})}
							>
								{r.commit.subject}
							</span>
						)}
						<span className={cn('text-caption', quiet)}>{HINT[r.action]}</span>
					</Row>
				))}
			</RowList>
			{invalid && <p className="text-error">{invalid}</p>}
			<div className="mt-1 flex justify-end gap-2">
				<Button onClick={onClose}>Cancel</Button>
				<Button variant="primary" disabled={!rows || !!invalid || running || !changed} onClick={start}>
					{running ? 'Rebasing…' : 'Start rebase'}
				</Button>
			</div>
		</Modal>
	);
}
