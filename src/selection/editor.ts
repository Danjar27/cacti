import { getChunks, getOriginalDoc } from '@codemirror/merge';
import { type Decoration, EditorView } from '@codemirror/view';
import type { Selection } from './context';
import { displayRows } from './rows';
import type { LineModel } from './Selection';

export function editorLines(view: EditorView): LineModel & { redraw: () => void } {
	const { state } = view;
	const chunks = getChunks(state)?.chunks;
	const original = chunks ? getOriginalDoc(state) : undefined;
	const rows = displayRows(state.doc, original, chunks);
	let selected: Selection | null = null;
	function section(anchor: number) {
		let first = 0,
			last = rows.size - 1;
		function limit(from: number, to: number, deco: Decoration) {
			if (from === to || !deco.spec.block || !deco.spec.widget) {
				return;
			}
			const start = rows.index('current', state.doc.lineAt(from).number);
			const end = rows.index('current', state.doc.lineAt(to).number);
			if (start < 0) {
				return;
			}
			if (anchor < start) {
				last = Math.min(last, start - 1);
			} else {
				first = Math.max(first, end < 0 ? rows.size : end + 1);
			}
		}
		// Merge exposes collapsed blocks as replacement decorations, including offscreen folds.
		if (chunks) {
			for (const set of view.state.facet(EditorView.decorations)) {
				if (typeof set === 'function') {
					continue;
				}
				set.between(0, state.doc.length, limit);
			}
		}
		return { first, last };
	}
	function picked(i: number) {
		return selected !== null && i >= selected.first && i <= selected.last;
	}
	function redraw() {
		const deleted: number[] = [];
		for (const cell of view.dom.querySelectorAll<HTMLElement>('.cm-diffNumbers [data-line]')) {
			const old = cell.closest('.cm-gutterDeleted') !== null;
			const index = rows.index(old ? 'old' : 'current', Number(cell.dataset.line));
			if (index < 0) {
				delete cell.dataset.row;
				continue;
			}
			cell.dataset.row = String(index);
			cell.title = 'Select line · Shift-click to extend · Right-click to copy';
			cell.classList.toggle('picked', picked(index));
			if (old) {
				deleted.push(index);
			}
		}
		let at = 0;
		for (const line of view.contentDOM.querySelectorAll('.cm-deletedLine')) {
			line.classList.toggle('line-picked', picked(deleted[at++]));
		}
		for (const line of view.contentDOM.querySelectorAll('.cm-line')) {
			const n = state.doc.lineAt(view.posAtDOM(line)).number;
			line.classList.toggle('line-picked', picked(rows.index('current', n)));
		}
	}
	return {
		read: rows.read,
		section,
		redraw,
		paint(next) {
			selected = next;
			redraw();
		},
		reveal(index) {
			const row = rows.read({ first: index, last: index })[0];
			const pos = row?.current
				? state.doc.line(row.current).from
				: chunks?.find(
						(c) =>
							original && row?.old && original.line(row.old).from >= c.fromA && original.line(row.old).from < c.toA,
					)?.fromB;
			if (pos !== undefined) {
				view.dispatch({ effects: EditorView.scrollIntoView(pos) });
			}
		},
	};
}
