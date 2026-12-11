import { MergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import type { FileDiff } from '../bindings/FileDiff';
import { cn } from './cn';
import { highlight, languageFor } from './highlight';
import { empty, errorText } from './styles';

export const editorTheme = EditorView.theme(
	{
		'&': {
			backgroundColor: 'var(--color-editor)',
			color: 'var(--color-fg)',
			fontSize: 'var(--text-sm)',
			height: '100%',
		},
		'.cm-content': { fontFamily: 'var(--font-mono)' },
		'.cm-gutters': { backgroundColor: 'var(--color-editor)', color: 'var(--color-dim)', border: 'none' },
		'.cm-changedLine': { backgroundColor: 'var(--color-accent-tint) !important' },
		'.cm-deletedChunk': { backgroundColor: 'var(--color-danger-tint)' },
		'&.cm-merge-a .cm-changedLine': { backgroundColor: 'var(--color-danger-tint) !important' },
		'&.cm-merge-b .cm-changedLine': { backgroundColor: 'var(--color-added-tint) !important' },
		'.cm-changedText': { backgroundImage: 'none !important' },
		'&.cm-merge-a .cm-changedText': { backgroundColor: '#f2767c40' },
		'&.cm-merge-b .cm-changedText': { backgroundColor: '#50cd9040' },
	},
	{ dark: true },
);

const ext = [lineNumbers(), EditorView.editable.of(false), EditorState.readOnly.of(true), editorTheme];

/** Read-only side-by-side diff. */
export default function DiffView({ diff }: { diff: FileDiff }) {
	const host = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!host.current || diff.binary) {
			return;
		}
		let view: MergeView | undefined;
		let stale = false;
		languageFor(diff.path).then((lang) => {
			if (stale || !host.current) {
				return;
			}
			const extensions = [...ext, highlight, lang ?? []];
			view = new MergeView({
				a: { doc: diff.old_text, extensions },
				b: { doc: diff.new_text, extensions },
				parent: host.current,
				collapseUnchanged: { margin: 4, minSize: 8 },
				gutter: true,
			});
		});
		return () => {
			stale = true;
			view?.destroy();
		};
	}, [diff]);
	if (diff.binary) {
		return <div className={empty}>Binary file</div>;
	}
	return <div className="min-h-0 flex-1 overflow-auto [&_.cm-mergeView]:h-full" ref={host} />;
}

/** The diff once loaded, with its loading and error states. */
export function DiffPane({ diff, error }: { diff: FileDiff | null; error: string | null }) {
	if (error) {
		return <div className={cn(empty, errorText)}>{error}</div>;
	}
	return diff ? <DiffView diff={diff} /> : <div className={empty}>Loading…</div>;
}
