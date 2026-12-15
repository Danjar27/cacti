import { expect, test } from 'bun:test';
import { markdown, select } from './context';

const repo = { name: 'cacti', root: '/private/cacti', head: { branch: 'main', short_hash: 'a1b2c3d' } };
test('a fresh anchor resets the range and extension stops at section boundaries', () => {
	const section = { first: 5, last: 14 };
	expect(select(12, 12, section)).toEqual({ anchor: 12, first: 12, last: 12 });
	expect(select(12, 8, section)).toEqual({ anchor: 12, first: 8, last: 12 });
	expect(select(12, 1, section).first).toBe(5);
	expect(select(12, 20, section).last).toBe(14);
	expect(select(6, 6, section)).toEqual({ anchor: 6, first: 6, last: 6 });
});
test('three lines at HEAD', () => {
	const code = ['export function label(path: string) {', "  return path.split('/').pop();", '}'];
	expect(
		markdown(
			repo,
			{ path: 'src/api.ts' },
			code.map((text, i) => ({ current: i + 12, text })),
		),
	).toBe(
		[
			'- Repository: `cacti`',
			'- File: `api.ts`',
			'- Path: `src/api.ts`',
			'- Checkout: `main`',
			'- Source: `HEAD (a1b2c3d)`',
			'- Lines: `12-14`',
			'',
			'```ts',
			...code,
			'```',
		].join('\n'),
	);
});
test('detached rename with mixed rows and deletion only', () => {
	const detached = { ...repo, head: { ...repo.head, branch: null } };
	const source = { path: 'new', oldPath: 'old', comparison: 'commit abc' };
	const header = [
		'- Repository: `cacti`',
		'- File: `new`',
		'- Path: `new`',
		'- Old path: `old`',
		'- Checkout: `detached HEAD (a1b2c3d)`',
		'- Source: `commit abc`',
		'- Old lines: `7`',
	];
	const deletion = { old: 7, text: 'old' };
	expect(markdown(detached, source, [deletion])).toBe([...header, '', '```diff', '-old', '```'].join('\n'));
	expect(markdown(detached, source, [deletion, { current: 8, text: 'new' }])).toBe(
		[...header, '- New lines: `8`', '', '```diff', '-old', '+new', '```'].join('\n'),
	);
});
test('unknown language preserves blank lines and embedded fences', () => {
	expect(
		markdown(repo, { path: 'x.zzqx' }, [
			{ current: 1, text: '  ```' },
			{ current: 2, text: '' },
		])
			.split('\n\n')
			.slice(1)
			.join('\n\n'),
	).toBe('````\n  ```\n\n````');
});
