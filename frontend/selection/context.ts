import { LanguageDescription } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import type { RepoInfo } from '../bindings/RepoInfo';

export type Source = { path: string; oldPath?: string | null; comparison?: string };
export type Row = { old?: number; current?: number; text: string };
export type Interval = { first: number; last: number };
export type Selection = Interval & { anchor: number };

export function select(anchor: number, end: number, section: Interval): Selection {
	const edge = Math.max(section.first, Math.min(section.last, end));
	return { anchor, first: Math.min(anchor, edge), last: Math.max(anchor, edge) };
}

export function coordinates(rows: Row[], side: 'old' | 'current') {
	let first: number | undefined;
	let last: number | undefined;
	for (const row of rows) {
		const n = row[side];
		if (n !== undefined) {
			first ??= n;
			last = n;
		}
	}
	if (first === undefined) {
		return '';
	}
	return first === last ? String(first) : `${first}-${last}`;
}

function ticks(text: string, min: number) {
	let size = min;
	for (const match of text.matchAll(/`+/g)) {
		size = Math.max(size, match[0].length + 1);
	}
	return '`'.repeat(size);
}
function field(name: string, value: string) {
	const fence = ticks(value, 1);
	const pad = /^[` ]|[` ]$/.test(value) ? ' ' : '';
	return `- ${name}: ${fence}${pad}${value.replace(/\n/g, '\\n').replace(/\r/g, '\\r')}${pad}${fence}`;
}

export function markdown(repo: RepoInfo, source: Source, rows: Row[]) {
	const { path, oldPath, comparison } = source;
	const file = path.split('/').pop() ?? path;
	const hash = repo.head.short_hash;
	const head = hash ? `HEAD (${hash})` : 'HEAD';
	const fields = [field('Repository', repo.name), field('File', file), field('Path', path)];
	if (oldPath && oldPath !== path) {
		fields.push(field('Old path', oldPath));
	}
	fields.push(field('Checkout', repo.head.branch ?? `detached ${head}`), field('Source', comparison ?? head));
	const old = coordinates(rows, 'old');
	const current = coordinates(rows, 'current');
	if (old) {
		fields.push(field('Old lines', old));
	}
	if (current) {
		fields.push(field(comparison ? 'New lines' : 'Lines', current));
	}
	const code = rows
		.map((row) => {
			if (!comparison) {
				return row.text;
			}
			if (row.old === undefined) {
				return `+${row.text}`;
			}
			const prefix = row.current === undefined ? '-' : ' ';
			return prefix + row.text;
		})
		.join('\n');
	const fence = ticks(code, 3);
	const lang = LanguageDescription.matchFilename(languages, file);
	const ext = file.split('.').pop()?.toLowerCase();
	const language = ext && lang?.extensions.includes(ext) ? ext : (lang?.alias.find((a) => /^[\w+-]+$/.test(a)) ?? '');
	const tag = comparison ? 'diff' : language;
	return [...fields, '', fence + tag, code, fence].join('\n');
}
