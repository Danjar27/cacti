import { unifiedMergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import type { FileDiff } from '../bindings/FileDiff';
import { cn } from './cn';
import { diffGutters } from './diffGutters';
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
		'.cm-changedLine': { backgroundColor: 'var(--color-added-tint) !important' },
		'.cm-deletedChunk': { backgroundColor: 'var(--color-danger-tint)' },
		'.cm-changedText': { backgroundImage: 'none !important', backgroundColor: 'var(--color-added-strong)' },
		'.cm-deletedText': { backgroundColor: 'var(--color-danger-strong) !important' },
		'.cm-collapsedLines': {
			backgroundImage: 'none !important',
			backgroundColor: 'var(--color-row-hover)',
			color: 'var(--color-muted)',
			padding: '4px 12px',
			cursor: 'pointer',
		},
		// The merge theme draws a dotted bar on each side of the label.
		'.cm-collapsedLines:before, .cm-collapsedLines:after': { content: 'none' },
	},
	{ dark: true },
);

const ext = [EditorView.editable.of(false), EditorState.readOnly.of(true), editorTheme];

/** Read-only unified diff: removed lines sit above the added ones, long unchanged stretches are collapsed. */
export default function DiffView({ diff }: { diff: FileDiff }) {
	const host = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!host.current || diff.binary) {
			return;
		}
		let view: EditorView | undefined;
		let stale = false;
		languageFor(diff.path).then((lang) => {
			if (stale || !host.current) {
				return;
			}
			view = new EditorView({
				parent: host.current,
				state: EditorState.create({
					doc: diff.new_text,
					extensions: [
						unifiedMergeView({
							original: diff.old_text,
							gutter: false,
							mergeControls: false,
							collapseUnchanged: { margin: 4, minSize: 8 },
						}),
						diffGutters,
						...ext,
						highlight,
						lang ?? [],
					],
				}),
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
	return <div className="min-h-0 flex-1 overflow-hidden [&_.cm-editor]:h-full" ref={host} />;
}

/** The diff once loaded, with its loading and error states. */
export function DiffPane({ diff, error }: { diff: FileDiff | null; error: string | null }) {
	if (error) {
		return <div className={cn(empty, errorText)}>{error}</div>;
	}
	return diff ? <DiffView diff={diff} /> : <div className={empty}>Loading…</div>;
}
