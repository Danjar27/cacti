import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { FileDiff } from '../bindings/FileDiff';
import Button from './Button';
import { cn } from './cn';
import { DiffPane } from './DiffView';
import Modal from './Modal';
import { PaneBar } from './Pane';
import { mono } from './styles';

/** Modal diff window; `load` fetches the diff. Esc closes. */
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
		const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
		window.addEventListener('keydown', esc);
		return () => window.removeEventListener('keydown', esc);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	return (
		<Modal label={title} onClose={onClose} className="h-[88vh] w-[92vw]">
			<PaneBar className="px-4">
				<span className={cn(mono, 'min-w-0 truncate text-on-neutral')}>{title}</span>
				<div className="flex-1" />
				<Button variant="quiet" icon onClick={onClose} aria-label="Close">
					<XIcon size={16} aria-hidden="true" />
				</Button>
			</PaneBar>
			<DiffPane oldPath={oldPath} comparison={`commit ${hash}^ → ${hash}`} diff={diff} error={error} />
		</Modal>
	);
}
