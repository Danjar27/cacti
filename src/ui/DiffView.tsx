import { MergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import type { FileDiff } from '../bindings/FileDiff';

const theme = EditorView.theme(
	{
		'&': { backgroundColor: 'var(--bg)', color: 'var(--text)', fontSize: '12px', height: '100%' },
		'.cm-content': { fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace' },
		'.cm-gutters': { backgroundColor: 'var(--bg)', color: '#5a5d63', border: 'none' },
		'.cm-changedLine': { backgroundColor: '#2c3a52 !important' },
		'.cm-deletedChunk': { backgroundColor: '#4a2b2e' },
		'&.cm-merge-a .cm-changedLine': { backgroundColor: '#4a2b2e !important' },
		'&.cm-merge-b .cm-changedLine': { backgroundColor: '#2b3f2e !important' },
		'.cm-changedText': { backgroundImage: 'none !important' },
		'&.cm-merge-a .cm-changedText': { backgroundColor: '#7a3a3f88' },
		'&.cm-merge-b .cm-changedText': { backgroundColor: '#3f6b3a88' },
	},
	{ dark: true },
);

const ext = [lineNumbers(), EditorView.editable.of(false), EditorState.readOnly.of(true), theme];

/** Read-only side-by-side diff. */
export default function DiffView({ diff }: { diff: FileDiff }) {
	const host = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!host.current || diff.binary) {
			return;
		}
		const view = new MergeView({
			a: { doc: diff.old_text, extensions: ext },
			b: { doc: diff.new_text, extensions: ext },
			parent: host.current,
			collapseUnchanged: { margin: 4, minSize: 8 },
			gutter: true,
		});
		return () => view.destroy();
	}, [diff]);
	if (diff.binary) {
		return <div className="empty">Binary file</div>;
	}
	return <div className="diff-host" ref={host} />;
}

/** The diff once loaded, with its loading and error states. */
export function DiffPane({ diff, error }: { diff: FileDiff | null; error: string | null }) {
	if (error) {
		return <div className="empty error">{error}</div>;
	}
	return diff ? <DiffView diff={diff} /> : <div className="empty">Loading…</div>;
}
