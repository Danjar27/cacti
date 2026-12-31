import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { FileDiff } from '../bindings/FileDiff';
import Button from './Button';
import { cn } from './cn';
import { DiffPane } from './DiffView';
import { Pane, PaneBar } from './Pane';
import { mono } from './styles';

/** Diff window that covers its positioned parent; `load` fetches the diff. Esc closes. */
export default function DiffOverlay({
	hash,
	oldPath,
	title,
	load,
	onClose,
}: {
	hash: string;
	oldPath: string | null;
	title: string;
	load: () => Promise<FileDiff>;
	onClose: () => void;
}) {
	const [diff, setDiff] = useState<FileDiff | null>(null);
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		load().then(setDiff, (e) => setError(String(e)));
		const esc = (e: KeyboardEvent) =>
			e.key === 'Escape' && !document.querySelector('[data-overlay], :popover-open') && onClose();
		window.addEventListener('keydown', esc);
		return () => window.removeEventListener('keydown', esc);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	return (
		<Pane role="region" aria-label={title} className="absolute inset-0 z-20">
			<PaneBar>
				<span className={cn(mono, 'min-w-0 truncate px-2 text-on-neutral')}>{title}</span>
				<div className="flex-1" />
				<Button variant="quiet" icon onClick={onClose} aria-label="Close">
					<XIcon size={16} aria-hidden="true" />
				</Button>
			</PaneBar>
			<DiffPane oldPath={oldPath} comparison={`commit ${hash}^ → ${hash}`} diff={diff} error={error} />
		</Pane>
	);
}
