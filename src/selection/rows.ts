import type { Chunk } from '@codemirror/merge';
import type { Text } from '@codemirror/state';
import type { Hunk } from '../bindings/Hunk';
import type { Interval, Row } from './context';

export function hunkRows(hunk: Hunk): Row[] {
	const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(hunk.header);
	if (!match) {
		return [];
	}
	let old = Number(match[1]),
		current = Number(match[2]);
	const rows: Row[] = [];
	for (const line of hunk.lines) {
		if (!/^[+ -]/.test(line)) {
			continue;
		}
		rows.push({
			old: line.startsWith('+') ? undefined : old++,
			current: line.startsWith('-') ? undefined : current++,
			text: line.slice(1).replace(/\r$/, ''),
		});
	}
	return rows;
}

// Store one span per change or run of context. Only read the selected text on copy.
type Span = Interval & { old?: number; current?: number };
export function lineCount(doc: Text) {
	return doc.lines - Number(doc.line(doc.lines).length === 0);
}
export function displayRows(doc: Text, original?: Text, chunks: readonly Chunk[] = []) {
	const spans: Span[] = [];
	let size = 0,
		old = 1,
		current = 1;
	function append(count: number, kind: 'context' | 'added' | 'removed') {
		if (count <= 0) {
			return;
		}
		const span: Span = { first: size, last: size + count - 1 };
		if (kind !== 'removed') {
			span.current = current;
			current += count;
		}
		if (kind !== 'added' && original) {
			span.old = old;
			old += count;
		}
		spans.push(span);
		size += count;
	}
	function start(text: Text, pos: number) {
		return pos > text.length ? lineCount(text) + 1 : text.lineAt(pos).number;
	}
	if (original) {
		for (const c of chunks) {
			append(start(doc, c.fromB) - current, 'context');
			append(start(original, c.toA) - old, 'removed');
			append(start(doc, c.toB) - current, 'added');
		}
	}
	append(lineCount(doc) - current + 1, 'context');

	function index(side: 'old' | 'current', n: number) {
		const span = spans.find((s) => s[side] !== undefined && n >= s[side] && n - s[side] <= s.last - s.first);
		return span ? span.first + n - (span[side] ?? 0) : -1;
	}
	function rowAt(s: Span, offset: number) {
		const old = s.old === undefined ? undefined : s.old + offset;
		const current = s.current === undefined ? undefined : s.current + offset;
		const text = current ? doc.line(current).text : (original?.line(old ?? 1).text ?? '');
		return { old, current, text };
	}
	function read(range: Interval) {
		const rows: Row[] = [];
		for (const s of spans) {
			for (let i = Math.max(range.first, s.first); i <= Math.min(range.last, s.last); i++) {
				const offset = i - s.first;
				rows.push(rowAt(s, offset));
			}
		}
		return rows;
	}
	return { size, index, read };
}
