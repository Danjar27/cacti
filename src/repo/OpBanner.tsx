import type { Tab } from '../App';
import { act } from '../actions';
import type { RepoOp } from '../bindings/RepoOp';
import { button } from '../ui/styles';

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
		<div className="flex items-center gap-2.5 border-b border-[#6b5420] bg-[#3d3220] px-3 py-1.5">
			<span className="text-fg-strong">{OP_LABEL[op]} in progress</span>
			<span className="text-muted">
				{conflicts
					? `${conflicts} conflicted ${conflicts === 1 ? 'file' : 'files'}: resolve them in your editor, then stage them in Changes.`
					: 'Stage your fixes in Changes, then continue.'}
			</span>
			<div className="flex-1" />
			{conflicts > 0 && tab !== 'changes' && (
				<button type="button" className={button.base} onClick={onShowConflicts}>
					Show conflicts
				</button>
			)}
			<button
				type="button"
				className={button.primary}
				disabled={conflicts > 0}
				onClick={() => act({ type: 'OpContinue' })}
			>
				Continue
			</button>
			{op !== 'Merge' && (
				<button type="button" className={button.base} onClick={() => act({ type: 'OpSkip' })}>
					Skip
				</button>
			)}
			<button
				type="button"
				className={button.danger}
				onClick={() => act({ type: 'OpAbort' }, `${OP_LABEL[op]} aborted`)}
			>
				Abort
			</button>
		</div>
	);
}
