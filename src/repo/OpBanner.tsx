import type { Tab } from '../App';
import { act } from '../actions';
import type { RepoOp } from '../bindings/RepoOp';

const OP_LABEL: Record<RepoOp, string> = {
	Merge: 'Merge',
	Rebase: 'Rebase',
	CherryPick: 'Cherry-pick',
	Revert: 'Revert',
};

type Props = { op: RepoOp; conflicts: number; tab: Tab; onShowConflicts: () => void };

/** Banner for an in-progress merge, rebase, cherry-pick or revert. */
export default function OpBanner({ op, conflicts, tab, onShowConflicts }: Props) {
	return (
		<div className="op-banner">
			<span className="strong">{OP_LABEL[op]} in progress</span>
			<span className="muted">
				{conflicts
					? `${conflicts} conflicted ${conflicts === 1 ? 'file' : 'files'}: resolve them in your editor, then stage them in Changes.`
					: 'Stage your fixes in Changes, then continue.'}
			</span>
			<div className="spacer" />
			{conflicts > 0 && tab !== 'changes' && (
				<button type="button" className="btn" onClick={onShowConflicts}>
					Show conflicts
				</button>
			)}
			<button type="button" className="btn pri" disabled={conflicts > 0} onClick={() => act({ type: 'OpContinue' })}>
				Continue
			</button>
			{op !== 'Merge' && (
				<button type="button" className="btn" onClick={() => act({ type: 'OpSkip' })}>
					Skip
				</button>
			)}
			<button
				type="button"
				className="btn danger-btn"
				onClick={() => act({ type: 'OpAbort' }, `${OP_LABEL[op]} aborted`)}
			>
				Abort
			</button>
		</div>
	);
}
