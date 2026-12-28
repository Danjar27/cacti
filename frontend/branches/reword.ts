import { attempt, cleanError } from '../actions';
import * as api from '../api';
import { ask } from '../ui/Dialog';
import { toast } from '../ui/Toast';
import { rewordSteps } from './rewordSteps';

const isHead = async (hash: string) => (await api.getCommitDetails('HEAD')).hash === hash;

/** Asks for a new message for `hash`: amends HEAD, rebases for an older commit. */
export async function rewordCommit(hash: string) {
	try {
		const head = await isHead(hash);
		if (!head) {
			await api.rebasePlan(hash); // fail before asking if it can't be rebased
		}
		const message = (await api.getCommitDetails(hash)).message.trim();
		const r = await ask({
			title: `Reword ${hash.slice(0, 8)}`,
			message: head ? undefined : 'This rewrites this commit and every commit after it.',
			input: { label: 'Message', value: message, multiline: true },
			ok: 'Reword',
		});
		if (!r || r.value === message) {
			return;
		}
		// Read HEAD and the plan again: the branch may have moved while the dialog was open.
		await attempt(
			async () =>
				(await isHead(hash))
					? api.rewordHead(r.value)
					: api.rebaseStart(hash, rewordSteps(await api.rebasePlan(hash), r.value)),
			'Commit reworded',
		);
	} catch (e) {
		toast(cleanError(e), 'error');
	}
}
