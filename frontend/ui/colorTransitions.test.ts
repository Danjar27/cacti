import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';

/** Lints one snippet and counts the plugin reports. */
function reports(file: string, source: string): number {
	const dir = mkdtempSync('frontend/lint-probe-');
	try {
		writeFileSync(`${dir}/${file}`, source);
		const out = Bun.spawnSync(['node_modules/.bin/biome', 'lint', `${dir}/${file}`]);
		return (out.stdout.toString() + out.stderr.toString()).match(/probe\.\w+:\d+:\d+ plugin/g)?.length ?? 0;
	} finally {
		rmSync(dir, { recursive: true });
	}
}

// biome-ignore lint/plugin: the classes the rule must reject are this test's input.
test.each(['transition-colors', 'transition', 'hover:transition-all', 'transition-[background-color]'])(
	'rejects the class %s',
	(name) => {
		expect(reports('probe.tsx', `export const A = () => <div className="p-2 ${name}" />;\n`)).toBe(1);
	},
);

test.each(['transition: color 120ms', 'transition-property: background-color', 'transition: all 1s'])(
	'rejects %s in CSS',
	(rule) => {
		expect(reports('probe.css', `a {\n\t${rule};\n}\n`)).toBe(1);
	},
);

test('accepts movement and opacity', () => {
	expect(reports('probe.tsx', 'export const A = () => <div className="transition-transform" />;\n')).toBe(0);
	expect(reports('probe.css', 'a {\n\ttransition: transform 120ms;\n}\n')).toBe(0);
});
