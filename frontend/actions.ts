import * as api from './api';
import type { Action } from './bindings/Action';
import { toast } from './ui/Toast';

/** Tell every view the repository may have changed. */
export const notifyChanged = () => window.dispatchEvent(new Event('cacti:changed'));

/** Git's error text without its `hint:` advice lines. */
export const cleanError = (e: unknown) =>
	String(e)
		.split('\n')
		.filter((l) => l.trim() && !l.startsWith('hint:'))
		.join('\n');

/** The toast for a failed action: a conflict hint only if this action left an operation in progress.
 * @internal exported for tests
 */
export function failureMessage(e: unknown, opBefore: string | null, opAfter: string | null): string {
	return !opBefore && opAfter
		? 'Stopped on conflicts. Resolve them, stage the files in Changes, then press Continue.'
		: cleanError(e);
}

/** Runs a backend call, toasting failures and refreshing views afterwards. Returns success. */
export async function attempt(work: () => Promise<unknown>, success?: string): Promise<boolean> {
	const opBefore = await api.getOp().catch(() => null);
	try {
		await work();
		if (success) {
			toast(success);
		}
		return true;
	} catch (e) {
		const opAfter = await api.getOp().catch(() => null);
		toast(failureMessage(e, opBefore, opAfter), 'error');
		return false;
	} finally {
		notifyChanged();
	}
}

export const act = (action: Action, success?: string) => attempt(() => api.runAction(action), success);
