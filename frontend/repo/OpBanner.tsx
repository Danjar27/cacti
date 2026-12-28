import { act } from '../actions';
import type { RepoOp } from '../bindings/RepoOp';
import Banner from '../ui/Banner';
import Button from '../ui/Button';
import type { Tab } from '../Workspace';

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
		<div className="mx-(--pane-gap) mb-(--pane-gap)">
			<Banner
				actions={
					<>
						{conflicts > 0 && tab !== 'changes' && <Button onClick={onShowConflicts}>Show conflicts</Button>}
						<Button variant="primary" disabled={conflicts > 0} onClick={() => act({ type: 'OpContinue' })}>
							Continue
						</Button>
						{op !== 'Merge' && <Button onClick={() => act({ type: 'OpSkip' })}>Skip</Button>}
						<Button variant="danger" onClick={() => act({ type: 'OpAbort' }, `${OP_LABEL[op]} aborted`)}>
							Abort
						</Button>
					</>
				}
			>
				<span className="font-semibold text-caution">{OP_LABEL[op]} in progress</span>{' '}
				<span className="text-on-neutral">
					{conflicts
						? `${conflicts} conflicted ${conflicts === 1 ? 'file' : 'files'}: resolve them in your editor, then stage them in Changes.`
						: 'Stage your fixes in Changes, then continue.'}
				</span>
			</Banner>
		</div>
	);
}
