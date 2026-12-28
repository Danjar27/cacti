import { expect, test } from 'bun:test';
import { parsePins, togglePin } from './pins';

test('main is pinned until the user unpins it', () => {
	const initial = parsePins(null);
	expect(initial).toContain('LocalBranchmain');
	const unpinned = togglePin(initial, 'LocalBranchmain');
	expect(parsePins(JSON.stringify(unpinned))).not.toContain('LocalBranchmain');
	expect(togglePin(unpinned, 'LocalBranchmain')).toContain('LocalBranchmain');
});
