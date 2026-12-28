import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { FileDiff } from '../bindings/FileDiff';
import { cn } from './cn';
import { DiffPane } from './DiffView';
import { button, mono, overlay, panelHead } from './styles';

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
		<div className={overlay} onClick={onClose}>
			<div
				className="flex h-[88vh] w-[92vw] flex-col overflow-hidden rounded-lg border border-outline bg-neutral-container"
				onClick={(e) => e.stopPropagation()}
			>
				<div className={panelHead}>
					<span className={cn(mono, 'min-w-0 truncate text-on-neutral')}>{title}</span>
					<div className="flex-1" />
					<button type="button" className={button.icon} onClick={onClose} aria-label="Close">
						<XIcon size={16} aria-hidden="true" />
					</button>
				</div>
				<DiffPane oldPath={oldPath} comparison={`commit ${hash}^ → ${hash}`} diff={diff} error={error} />
			</div>
		</div>
	);
}
