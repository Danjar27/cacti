import type { Extension } from '@codemirror/state';
import { EditorView, GutterMarker, gutter } from '@codemirror/view';
import type { BlameLine } from '../bindings/BlameLine';

const NAME_MAX = 14;
const date = (t: number) => new Date(t * 1000).toLocaleDateString('en-GB');

class Cell extends GutterMarker {
	constructor(
		readonly text: string,
		readonly tone: string,
		readonly tip: string,
	) {
		super();
	}
	eq(o: Cell) {
		return o.text === this.text && o.tone === this.tone && o.tip === this.tip;
	}
	toDOM() {
		const el = document.createElement('div');
		el.className = `cm-blame ${this.tone}`;
		el.textContent = this.text || '\u00a0';
		el.title = this.tip;
		return el;
	}
}

const name = (a: string) => (a.length > NAME_MAX ? `${a.slice(0, NAME_MAX - 1)}…` : a);
const label = (b: BlameLine) => (b.committed ? `${date(b.time)}  ${name(b.author)}` : 'Uncommitted');

/** A gutter of date and author per line; a run of lines from one commit is one block. */
export function blameGutter(blame: BlameLine[]): Extension {
	let run = 0;
	const cells = blame.map((b, i) => {
		const first = blame[i - 1]?.hash !== b.hash || blame[i - 1]?.committed !== b.committed;
		run += first ? 1 : 0;
		const alternate = run % 2 ? 'cm-blame-a' : 'cm-blame-b';
		const tone = b.committed ? alternate : 'cm-blame-new';
		const tip = b.committed ? `${b.author}\n${date(b.time)} · ${b.hash}\n${b.summary}` : 'Not committed yet';
		return new Cell(first ? label(b) : '', tone, tip);
	});
	const widest = blame.reduce((w, b) => (label(b).length > w.length ? label(b) : w), '');
	return [
		gutter({
			class: 'cm-blame-gutter',
			lineMarker: (view, line) => cells[view.state.doc.lineAt(line.from).number - 1] ?? null,
			initialSpacer: () => new Cell(widest, '', ''),
		}),
		EditorView.baseTheme({
			'.cm-blame-gutter .cm-gutterElement': { padding: '0' },
			'.cm-blame': {
				padding: '0 10px',
				whiteSpace: 'pre',
				fontSize: 'var(--text-xs)',
				color: 'var(--color-subtle)',
			},
			'.cm-blame-a': { backgroundColor: 'var(--color-blame-a)' },
			'.cm-blame-b': { backgroundColor: 'var(--color-blame-b)' },
			'.cm-blame-new': { backgroundColor: 'var(--color-blame-new)', color: 'var(--color-fg-strong)' },
		}),
	];
}
