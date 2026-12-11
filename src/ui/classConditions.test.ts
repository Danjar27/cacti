import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';

/** Runs the class-conditions Biome plugin over one JSX snippet and counts its reports. */
function reports(jsx: string): number {
	const dir = mkdtempSync('lint-probe-');
	try {
		writeFileSync(`${dir}/probe.tsx`, `export const A = (d: boolean, e: boolean) => ${jsx};\n`);
		const out = Bun.spawnSync(['node_modules/.bin/biome', 'lint', `${dir}/probe.tsx`]);
		return (out.stdout.toString() + out.stderr.toString()).match(/probe\.tsx:\d+:\d+ plugin/g)?.length ?? 0;
	} finally {
		rmSync(dir, { recursive: true });
	}
}

test.each([
	["<div className={d ? 'a' : 'b'} />"],
	["<div className={d && 'a'} />"],
	["<div className={cn('x', d ? 'a' : 'b')} />"],
	["<div className={cn('x', d && 'a')} />"],
	["<div className={cn('x', { a: d }, { b: !d })} />"],
	["<div className={cn({ a: d }, 'x', { b: !d })} />"],
	['<div className={`x ${d ? 1 : 2}`} />'],
])('rejects %s', (jsx) => {
	expect(reports(jsx)).toBe(1);
});

test.each([["<div className={cn('x', { a: d && e, b: !d })} />"], ["<div className=\"x\" title={d ? 'a' : 'b'} />"]])(
	'accepts %s',
	(jsx) => {
		expect(reports(jsx)).toBe(0);
	},
);
