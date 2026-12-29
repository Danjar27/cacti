import { unifiedMergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { Decoration, EditorView, MatchDecorator, ViewPlugin, type ViewUpdate } from '@codemirror/view';
import { useLayoutEffect, useRef } from 'react';
import type { BlameLine } from '../bindings/BlameLine';
import type { FileDiff } from '../bindings/FileDiff';
import { editorLines } from '../selection/editor';
import { useLines } from '../selection/Selection';
import { blameGutter } from './blameGutter';
import { cn } from './cn';
import { diffGutters } from './diffGutters';
import { highlight, languageFor } from './highlight';
import { lineHover } from './lineHover';
import { empty, errorText } from './styles';

const editorTheme = EditorView.theme(
	{
		'&': {
			backgroundColor: 'var(--color-neutral-container)',
			color: 'var(--color-on-neutral)',
			fontSize: 'var(--text-code)',
			height: '100%',
		},
		'.cm-content': { fontFamily: 'var(--font-mono)' },
		'.cm-gutters': {
			backgroundColor: 'var(--color-neutral-container)',
			color: 'var(--color-on-neutral-variant)',
			border: 'none',
		},
		'.cm-changedLine': { backgroundColor: 'var(--color-added-container) !important' },
		'.cm-deletedChunk': { backgroundColor: 'var(--color-error-container)' },
		'.cm-changedText': {
			backgroundImage: 'none !important',
			backgroundColor: 'color-mix(in srgb, var(--color-added) 14%, transparent)',
		},
		'.cm-deletedText': { backgroundColor: 'color-mix(in srgb, var(--color-error) 14%, transparent) !important' },
		'.cm-collapsedLines': {
			backgroundImage: 'none !important',
			backgroundColor: 'color-mix(in srgb, var(--color-on-neutral) 5%, transparent)',
			color: 'var(--color-on-neutral-variant)',
			padding: '4px 8px',
			cursor: 'pointer',
		},
		// The merge theme draws a dotted bar on each side of the label.
		'.cm-collapsedLines:before, .cm-collapsedLines:after': { content: 'none' },
	},
	{ dark: true },
);

const ext = [EditorView.editable.of(false), EditorState.readOnly.of(true), editorTheme];

type Comparison = { comparison: string; oldPath?: string | null };
/** A file's diff, read-only and highlighted. `Reader` also shows a single file, with blame. */
export default function DiffView({ diff, ...props }: { diff: FileDiff } & Comparison) {
	if (diff.binary) {
		return <div className={empty}>Binary file</div>;
	}
	return <Reader {...props} path={diff.path} text={diff.new_text} original={diff.old_text} />;
}

/** Marks every case-insensitive occurrence of the words. */
function marks(words: string[]) {
	const deco = new MatchDecorator({
		regexp: new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi'),
		decoration: Decoration.mark({ class: 'cm-find' }),
	});
	return [
		ViewPlugin.fromClass(
			class {
				decorations;
				constructor(view: EditorView) {
					this.decorations = deco.createDeco(view);
				}
				update(u: ViewUpdate) {
					this.decorations = deco.updateDeco(u, this.decorations);
				}
			},
			{ decorations: (v) => v.decorations },
		),
		EditorView.baseTheme({
			'.cm-find': { backgroundColor: 'color-mix(in srgb, var(--color-primary) 40%, transparent)' },
		}),
	];
}

/** Tints line `line` (from 1) of `text`. */
function lineMark(text: string, line?: number) {
	const from = line
		? text
				.split('\n')
				.slice(0, line - 1)
				.join('\n').length + (line > 1 ? 1 : 0)
		: -1;
	return from < 0 || from > text.length
		? []
		: EditorView.decorations.of(Decoration.set([Decoration.line({ class: 'cm-jump' }).range(from)]));
}

/** Scrolls line `line` (from 1) to the middle. */
function scrollToLine(view: EditorView, line?: number) {
	if (line && line <= view.state.doc.lines) {
		view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'center' }) });
	}
}

export function Reader({
	path,
	text,
	original,
	comparison,
	oldPath,
	find,
	blame,
	onBlame,
	line,
}: {
	path: string;
	text: string;
	original?: string;
	comparison?: string;
	oldPath?: string | null;
	/** Words to mark in the text. */
	find?: string[];
	/** Last change per line, shown as a column left of the line numbers. */
	blame?: BlameLine[];
	/** Called with a commit's full hash when its blame label or bar is clicked. */
	onBlame?: (hash: string) => void;
	/** A line to scroll to and select, counted from 1. */
	line?: number;
}) {
	// A ref, so a new callback each render does not rebuild the editor.
	const open = useRef(onBlame);
	open.current = onBlame;
	const { host, model, controls, clear } = useLines({ path, comparison, oldPath });
	useLayoutEffect(() => {
		let view: EditorView | undefined;
		let stale = false;
		clear.current();
		languageFor(path).then((lang) => {
			if (stale || !host.current) {
				return;
			}
			let lines: ReturnType<typeof editorLines> | undefined;
			view = new EditorView({
				parent: host.current,
				state: EditorState.create({
					doc: text,
					extensions: [
						original === undefined
							? []
							: unifiedMergeView({
									original,
									gutter: false,
									mergeControls: false,
									deletedChunkMaxLines: Infinity,
									collapseUnchanged: { margin: 4, minSize: 8 },
								}),
						blame?.length ? blameGutter(blame, (h) => open.current?.(h)) : [],
						diffGutters,
						lineHover,
						...ext,
						highlight,
						find?.length ? marks(find) : [],
						lineMark(text, line),
						lang ?? [],
						EditorView.updateListener.of(() => lines?.redraw()),
					],
				}),
			});
			lines = editorLines(view);
			model.current = lines;
			lines.redraw();
			scrollToLine(view, line);
		});
		return () => {
			stale = true;
			model.current = null;
			view?.destroy();
		};
	}, [path, text, original, find, blame, line, host, model, clear]);
	return (
		<>
			{controls}
			<section
				aria-label="Line selection. Space selects a line, Shift plus arrows extends. Shift F10 opens copy options."
				className="line-view min-h-0 flex-1 overflow-hidden [&_.cm-editor]:h-full"
				ref={host}
			/>
		</>
	);
}

export function DiffPane({ diff, error, ...props }: { diff: FileDiff | null; error: string | null } & Comparison) {
	if (error) {
		return <div className={cn(empty, errorText)}>{error}</div>;
	}
	return diff ? <DiffView diff={diff} {...props} /> : <div className={empty}>Loading…</div>;
}
