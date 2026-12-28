import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import * as api from '../api';
import type { ConsoleEntry } from '../bindings/ConsoleEntry';
import { cn } from '../ui/cn';
import { button, card, mono, panelHead, small } from '../ui/styles';

/** Bottom panel listing the git commands the app ran; a failed one opens to show its error. */
export default function ConsoleDrawer({ version, onClose }: { version: number; onClose: () => void }) {
	const [entries, setEntries] = useState<ConsoleEntry[]>([]);
	const [open, setOpen] = useState<number | null>(null);
	useEffect(() => {
		const load = () => api.getConsole().then((e) => setEntries(e.slice().reverse()));
		load();
		const t = setInterval(load, 1500);
		return () => clearInterval(t);
	}, [version]);
	return (
		<section className={cn(card, 'mx-2 mt-2 flex h-55 flex-none flex-col bg-neutral-container')}>
			<div className={panelHead}>
				<span className="text-on-neutral">Console</span>
				<span className={cn(small, 'text-on-neutral-variant')}>{entries.length} commands</span>
				<div className="flex-1" />
				<button type="button" className={button.icon} onClick={onClose} aria-label="Close console">
					<XIcon size={16} aria-hidden="true" />
				</button>
			</div>
			<div className={cn(mono, 'flex-1 select-text overflow-auto px-2 pb-2')}>
				{entries.map((e, i) => (
					<div
						key={i}
						className="flex flex-wrap gap-x-4 rounded-sm px-2 py-1 hover:bg-on-neutral/5"
						onClick={() => setOpen(open === i ? null : i)}
					>
						<span className="text-on-neutral-variant">{new Date(e.started_at_ms).toLocaleTimeString()}</span>
						<span className={cn({ 'text-error': e.code !== 0 })}>git {e.args.join(' ')}</span>
						<span className="text-on-neutral-variant">{e.duration_ms}ms</span>
						{e.code !== 0 && <span className="text-error">exit {e.code}</span>}
						{open === i && e.stderr && (
							<pre className="mt-1 mb-1 ml-20 basis-full whitespace-pre-wrap text-caution">{e.stderr}</pre>
						)}
					</div>
				))}
			</div>
		</section>
	);
}
