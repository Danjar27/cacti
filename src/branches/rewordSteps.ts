import type { Commit } from '../bindings/Commit';
import type { RebaseStep } from '../bindings/RebaseStep';

/** Rebase todo that rewords the oldest commit of `plan` and keeps the rest. */
export const rewordSteps = (plan: Array<Commit>, message: string): Array<RebaseStep> =>
	plan.map(({ hash }, i) => (i === 0 ? { action: 'Reword', hash, message } : { action: 'Pick', hash, message: null }));
