import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import * as api from '../api';
import type { ConsoleEntry } from '../bindings/ConsoleEntry';
import { cn } from '../ui/cn';
import { button, mono, panelHead, small } from '../ui/styles';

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
		<section className="flex h-55 flex-col border-t border-border bg-bg">
			<div className={panelHead}>
				<span className="text-fg-strong">Console</span>
				<span className={cn(small, 'text-muted')}>{entries.length} commands</span>
				<div className="flex-1" />
				<button type="button" className={button.icon} onClick={onClose} aria-label="Close console">
					<XIcon size={14} aria-hidden="true" />
				</button>
			</div>
			<div className={cn(mono, 'flex-1 select-text overflow-auto py-1')}>
				{entries.map((e, i) => (
					<div
						key={i}
						className="flex flex-wrap gap-x-3 px-2.5 py-px hover:bg-row-hover"
						onClick={() => setOpen(open === i ? null : i)}
					>
						<span className="text-muted">{new Date(e.started_at_ms).toLocaleTimeString()}</span>
						<span className={cn({ 'text-danger': e.code !== 0 })}>git {e.args.join(' ')}</span>
						<span className="text-muted">{e.duration_ms}ms</span>
						{e.code !== 0 && <span className="text-danger">exit {e.code}</span>}
						{open === i && e.stderr && (
							<pre className="mt-0.5 mb-1 ml-20 basis-full whitespace-pre-wrap text-warn">{e.stderr}</pre>
						)}
					</div>
				))}
			</div>
		</section>
	);
}
