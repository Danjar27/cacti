import { TrashIcon, XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import * as api from '../api';
import type { ConsoleEntry } from '../bindings/ConsoleEntry';
import Button from '../ui/Button';
import { cn } from '../ui/cn';
import { Pane, PaneBar } from '../ui/Pane';
import { Row } from '../ui/Row';

/** Bottom panel listing the git commands the app ran; a failed one opens to show its error. */
export default function ConsoleDrawer({
	version,
	height,
	onClose,
}: {
	version: number;
	height: number;
	onClose: () => void;
}) {
	const [entries, setEntries] = useState<ConsoleEntry[]>([]);
	const [open, setOpen] = useState<number | null>(null);
	useEffect(() => {
		const load = () => api.getConsole().then((e) => setEntries(e.slice().reverse()));
		load();
		const t = setInterval(load, 1500);
		return () => clearInterval(t);
	}, [version]);
	return (
		<Pane className="mx-(--pane-gap) flex-none" style={{ height }}>
			<PaneBar>
				<span className="pl-2 text-on-neutral">Console</span>
				<span className="text-caption text-on-neutral-variant">{entries.length} commands</span>
				<div className="flex-1" />
				<Button
					variant="quiet"
					icon
					disabled={entries.length === 0}
					title="Clear console"
					aria-label="Clear console"
					onClick={() =>
						api.clearConsole().then(() => {
							setEntries([]);
							setOpen(null);
						})
					}
				>
					<TrashIcon size={16} aria-hidden="true" />
				</Button>
				<Button variant="quiet" icon onClick={onClose} aria-label="Close console">
					<XIcon size={16} aria-hidden="true" />
				</Button>
			</PaneBar>
			<div className="flex flex-1 select-text flex-col gap-(--row-gap) overflow-auto p-2 font-mono text-code">
				{entries.map((e, i) => (
					<Row
						key={i}
						as="div"
						className="flex-wrap gap-x-4 py-1 whitespace-normal"
						onClick={() => setOpen(open === i ? null : i)}
					>
						<span className="text-on-neutral-variant">{new Date(e.started_at_ms).toLocaleTimeString()}</span>
						<span className={cn({ 'text-error': e.code !== 0 })}>git {e.args.join(' ')}</span>
						<span className="text-on-neutral-variant">{e.duration_ms}ms</span>
						{e.code !== 0 && <span className="text-error">exit {e.code}</span>}
						{open === i && e.stderr && (
							<pre className="mt-1 mb-1 ml-20 basis-full whitespace-pre-wrap text-caution">{e.stderr}</pre>
						)}
					</Row>
				))}
			</div>
		</Pane>
	);
}
