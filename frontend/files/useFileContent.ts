import { useEffect, useLayoutEffect, useState } from 'react';
import * as api from '../api';
import type { BlameLine } from '../bindings/BlameLine';
import type { FileText } from '../bindings/FileText';
import { blameEnabled } from '../settings/blame';

/** A file's text, null while loading, and its blame when that is on. */
export function useFileContent(sel: string | null, revision: string | null | undefined, stamp: number) {
	const [content, setContent] = useState<FileText | null>(null);
	const [blame, setBlame] = useState<BlameLine[]>([]);
	const [showBlame, setShowBlame] = useState(blameEnabled);
	useEffect(() => {
		const sync = () => setShowBlame(blameEnabled());
		window.addEventListener('cacti:blame', sync);
		return () => window.removeEventListener('cacti:blame', sync);
	}, []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: HEAD determines which snapshot the backend reads.
	useLayoutEffect(() => {
		let live = true;
		setContent(null);
		if (sel) {
			api.getFileText(sel).then(
				(result) => {
					if (live) {
						setContent(result);
					}
				},
				() => {
					if (live) {
						setContent({ text: '', binary: false });
					}
				},
			);
		}
		return () => {
			live = false;
		};
	}, [sel, revision]);

	// Blame follows the text, so the file shows first; the stamp refreshes it with edits.
	// biome-ignore lint/correctness/useExhaustiveDependencies: HEAD and the stamp mark new blame.
	useEffect(() => {
		let live = true;
		if (!sel || !showBlame) {
			setBlame([]);
			return;
		}
		api.getFileBlame(sel).then(
			(result) => live && setBlame((old) => (JSON.stringify(old) === JSON.stringify(result) ? old : result)),
			() => live && setBlame([]),
		);
		return () => {
			live = false;
		};
	}, [sel, showBlame, revision, stamp]);

	return { content, blame };
}
