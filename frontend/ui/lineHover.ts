import { EditorView, ViewPlugin } from '@codemirror/view';

// Not the blame column: the highlight stops at its bar.
const CELLS = '.cm-line, .cm-deletedLine, .cm-diffNumbers .cm-gutterElement, .cm-diffNumbers [data-line]';

/** Paints the whole row under the pointer, line number and code alike, like a hovered line number. */
export const lineHover = [
	ViewPlugin.define((view) => {
		let y = -1;
		const draw = () => {
			for (const cell of view.dom.querySelectorAll<HTMLElement>(CELLS)) {
				const r = cell.getBoundingClientRect();
				// A removed block's gutter cell spans all its lines; only one-line boxes count.
				cell.classList.toggle('cm-hovered', y >= r.top && y < r.bottom && r.height < view.defaultLineHeight * 2);
			}
		};
		view.dom.addEventListener('mousemove', (e) => {
			y = e.clientY;
			draw();
		});
		view.dom.addEventListener('mouseleave', () => {
			y = -1;
			draw();
		});
		view.scrollDOM.addEventListener('scroll', draw);
		return {};
	}),
	EditorView.theme({
		// Over the added and removed tints.
		'& .cm-hovered.cm-hovered': { backgroundColor: 'var(--color-primary-container) !important' },
		'.cm-gutters .cm-gutterElement.cm-hovered, .cm-gutters .cm-hovered': { color: 'var(--color-primary)' },
	}),
];
