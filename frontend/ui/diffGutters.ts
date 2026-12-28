import { type Chunk, getChunks, getOriginalDoc } from '@codemirror/merge';
import { type EditorState, type RangeSet, RangeSetBuilder, StateField } from '@codemirror/state';
import { EditorView, GutterMarker, gutter, gutterLineClass, gutterWidgetClass } from '@codemirror/view';

const chunksOf = (state: EditorState): readonly Chunk[] => getChunks(state)?.chunks ?? [];

/** Lines of the new text a chunk covers: [first, last], empty when the chunk only removes. */
const newLines = (state: EditorState, c: Chunk): [number, number] => [
	state.doc.lineAt(c.fromB).number,
	c.toB > c.fromB ? state.doc.lineAt(c.toB - 1).number : state.doc.lineAt(c.fromB).number - 1,
];

class Numbers extends GutterMarker {
	constructor(
		readonly lines: number[],
		cls = '',
	) {
		super();
		this.elementClass = cls;
	}
	eq(o: Numbers) {
		return o.elementClass === this.elementClass && o.lines.join() === this.lines.join();
	}
	toDOM() {
		const box = document.createElement('div');
		for (const n of this.lines) {
			const number = box.appendChild(document.createElement('div'));
			number.textContent = String(n);
			if (this.elementClass !== 'cm-numberSpacer') {
				number.dataset.line = String(n);
			}
		}
		return box;
	}
}

class Tint extends GutterMarker {
	constructor(cls: string) {
		super();
		this.elementClass = cls;
	}
}
const tint = new Tint('cm-gutterAdded');
const deletedTint = new Tint('cm-gutterDeleted');

/** Tints the gutter cells of added lines. */
const addedLines = StateField.define<RangeSet<GutterMarker>>({
	create(state) {
		const b = new RangeSetBuilder<GutterMarker>();
		for (const c of chunksOf(state)) {
			const [from, to] = newLines(state, c);
			for (let n = from; n <= to; n++) {
				const at = state.doc.line(n).from;
				b.add(at, at, tint);
			}
		}
		return b.finish();
	},
	update: (v) => v,
	provide: (f) => gutterLineClass.from(f),
});

const isDeletion = (widget: object) => 'buildDOM' in widget;

/**
 * A column of short horizontal pills (5×2px, fully rounded ends) down the left edge, over the row's tint. One tiny SVG tile repeated: cheap to paint. `space` spreads whole pills over each cell's height, so none is ever cut off.
 * CSS variables don't reach into an image, so the two colors are literals (--color-added, --color-danger).
 */
const dashes = (hex: string, tint: string) => {
	const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='5' height='4'><rect width='5' height='2' rx='1' fill='%23${hex}'/></svg>`;
	return `url("data:image/svg+xml,${svg}") left top / 5px 4px no-repeat space, ${tint}`;
};

/**
 * One number column for a unified merge view: new line numbers, plus the original ones beside removed lines.
 * Changed rows tint the whole gutter cell and carry a dotted stripe on the far left.
 * Must come after `unifiedMergeView`; use it instead of `lineNumbers`.
 */
export const diffGutters = [
	addedLines,
	gutterWidgetClass.of((_view, widget) => (isDeletion(widget) ? deletedTint : null)),
	gutter({
		class: 'cm-diffNumbers',
		lineMarker: (view, line) => new Numbers([view.state.doc.lineAt(line.from).number]),
		widgetMarker(view, widget, block) {
			const c = chunksOf(view.state).find((ch) => ch.fromB === block.from);
			if (!(c && isDeletion(widget)) || c.toA <= c.fromA) {
				return null;
			}
			const orig = getOriginalDoc(view.state);
			const from = orig.lineAt(c.fromA).number;
			const to = orig.lineAt(c.toA - 1).number;
			return new Numbers(
				Array.from({ length: to - from + 1 }, (_, i) => from + i),
				'cm-gutterDeleted',
			);
		},
		initialSpacer: (view) =>
			new Numbers(
				[Math.max(view.state.doc.lines, getChunks(view.state) ? getOriginalDoc(view.state).lines : 0)],
				'cm-numberSpacer',
			),
	}),
	EditorView.theme({
		'.cm-diffNumbers .cm-gutterElement [data-line], .cm-diffNumbers .cm-numberSpacer': {
			padding: '0 10px 0 14px',
			textAlign: 'right',
		},
		'.cm-diffNumbers .cm-gutterElement': { color: 'var(--color-fg)' },
		'.cm-gutterAdded': {
			color: 'var(--color-added)',
			background: dashes('50cd90', 'var(--color-added-tint)'),
		},
		'.cm-gutterDeleted': {
			color: 'var(--color-danger)',
			background: dashes('f2767c', 'var(--color-danger-tint)'),
		},
	}),
];
