import { expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';

const dir = `${import.meta.dir}/themes`;
type Tokens = Record<string, string>;
const themes = readdirSync(dir)
	.filter((f) => f.endsWith('.css'))
	.map((f) => {
		const css = readFileSync(`${dir}/${f}`, 'utf8');
		const modes = Object.fromEntries(
			[...css.matchAll(/\[data-mode="(\w+)"\] \{([^}]*)\}/g)].map(([, mode, body]) => [
				mode,
				Object.fromEntries([...body.matchAll(/--color-([\w-]+):\s*(#\w+);/g)].map(([, k, v]) => [k, v])) as Tokens,
			]),
		);
		return { id: f.replace('.css', ''), modes };
	});

const channel = (h: string, i: number) => {
	const c = Number.parseInt(h.slice(i, i + 2), 16) / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (h: string) => 0.2126 * channel(h, 1) + 0.7152 * channel(h, 3) + 0.0722 * channel(h, 5);
const ratio = (a: string, b: string) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

const surfaces = ['neutral', 'neutral-container', 'neutral-container-high', 'neutral-container-low'];
const text = [
	'on-neutral',
	'on-neutral-variant',
	'added',
	'error',
	'caution',
	'branch',
	'tag',
	'modified',
	'on-primary-container',
];
const pairs: [string, string, number][] = [
	...text.flatMap((t) => surfaces.map((s): [string, string, number] => [t, s, 4.5])),
	['on-primary', 'primary', 4.5],
	['on-neutral', 'primary-container', 4.5],
	['on-primary-container', 'primary-container', 4.5],
	['on-neutral', 'added-container', 4.5],
	['on-neutral', 'error-container', 4.5],
	['on-neutral', 'caution-container', 4.5],
	['neutral-container', 'neutral', 1.15],
	...[1, 2, 3, 4, 5, 6, 7, 8].map((n): [string, string, number] => [`lane-${n}`, 'neutral-container', 3]),
];

test('every theme defines both modes', () => {
	for (const t of themes) {
		expect(Object.keys(t.modes).sort(), t.id).toEqual(['dark', 'light']);
	}
});

test('every theme defines the same tokens in both modes', () => {
	const all = Object.keys(themes[0].modes.dark).sort();
	for (const t of themes) {
		for (const mode of ['dark', 'light']) {
			expect(Object.keys(t.modes[mode]).sort(), `${t.id} ${mode}`).toEqual(all);
		}
	}
});

test.each(themes.flatMap((t) => ['dark', 'light'].map((mode) => [t.id, mode, t.modes[mode]] as const)))(
	'%s %s contrast',
	(id, mode, tokens) => {
		for (const [fg, bg, min] of pairs) {
			expect(ratio(tokens[fg], tokens[bg]), `${id} ${mode}: ${fg} on ${bg} (min ${min})`).toBeGreaterThanOrEqual(min);
		}
	},
);
