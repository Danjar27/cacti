import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';

/** Lints one JSX snippet as a view, or as a shared component, and counts the shared-components reports. */
function reports(jsx: string, folder = 'frontend'): number {
	const dir = mkdtempSync(`${folder}/lint-probe-`);
	try {
		writeFileSync(`${dir}/probe.tsx`, `export const A = () => ${jsx};\n`);
		const out = Bun.spawnSync(['node_modules/.bin/biome', 'lint', `${dir}/probe.tsx`]);
		return (out.stdout.toString() + out.stderr.toString()).match(/probe\.tsx:\d+:\d+ plugin/g)?.length ?? 0;
	} finally {
		rmSync(dir, { recursive: true });
	}
}

test.each([
	['<button type="button">x</button>'],
	['<input />'],
	['<div className="rounded-panel" />'],
	['<div className="p-2 border" />'],
	["<div className={cn('p-2', 'hover:shadow-popover')} />"],
	["<div className={cn('p-2', { 'border-b': true })} />"],
])('rejects %s in a view', (jsx) => {
	expect(reports(jsx)).toBe(1);
});

test('accepts dots, and anything in a shared component', () => {
	expect(reports('<Button className="size-2 rounded-full" />')).toBe(0);
	expect(reports('<button type="button" className="rounded-panel" />', 'frontend/ui')).toBe(0);
});
