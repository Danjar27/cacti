import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import * as api from '../api';
import type { Commit } from '../bindings/Commit';
import { formatDate } from '../branches/LogTable';
import Button from '../ui/Button';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import { Pane, PaneBar } from '../ui/Pane';
import { quiet, Row, RowList } from '../ui/Row';
import { empty, mono, small } from '../ui/styles';

/** Bottom panel: a linear timeline of the commits that touched `path`. */
// ponytail: a folder's rows have no diff; one commit can touch many files, so only a single file opens one.
export default function HistoryPanel({
	path,
	file,
	onClose,
	onOpenDiff,
	onShowCommit,
}: {
	path: string;
	file: boolean;
	onClose: () => void;
	onOpenDiff: (hash: string) => void;
	onShowCommit: (hash: string) => void;
}) {
	const [commits, setCommits] = useState<Commit[] | null>(null);
	const [menu, setMenu] = useState<MenuState>(null);
	// The row whose diff is showing in the file view.
	const [picked, setPicked] = useState<string | null>(null);
	const openDiff = (hash: string) => {
		setPicked(hash);
		onOpenDiff(hash);
	};
	useEffect(() => {
		setCommits(null);
		setPicked(null);
		api.getPathLog(path, 500).then(setCommits, () => setCommits([]));
	}, [path]);
	return (
		<Pane className="mx-(--pane-gap) mt-(--pane-gap) h-72 flex-none">
			<PaneBar>
				<span className="pl-2 text-on-neutral">History</span>
				<span className={cn(mono, 'min-w-0 truncate text-on-neutral-variant')}>{path}</span>
				<span className={cn(small, 'text-on-neutral-variant')}>
					{commits ? `${commits.length} commits` : 'Loading…'}
				</span>
				<div className="flex-1" />
				<Button variant="quiet" icon onClick={onClose} aria-label="Close history">
					<XIcon size={16} aria-hidden="true" />
				</Button>
			</PaneBar>
			<RowList>
				{commits?.length === 0 && <div className={empty}>No commits touch this path.</div>}
				{commits?.map((c, i) => (
					<Row
						key={c.hash}
						onClick={() => file && openDiff(c.hash)}
						onDoubleClick={() => onShowCommit(c.hash)}
						onContextMenu={(e) => {
							e.preventDefault();
							setMenu({
								x: e.clientX,
								y: e.clientY,
								items: [
									{ label: 'Open diff', onClick: () => openDiff(c.hash), disabled: !file },
									{ label: 'Show in Branches', onClick: () => onShowCommit(c.hash) },
								],
							});
						}}
						selected={picked === c.hash}
						className="gap-4"
					>
						<span className="relative -my-1 h-9 w-3 flex-none" aria-hidden="true">
							<span
								className={cn('absolute left-1/2 w-px -translate-x-1/2 bg-outline', {
									'top-1/2': i === 0,
									'-top-0.5': i > 0,
									'bottom-1/2': i === commits.length - 1,
									'-bottom-0.5': i < commits.length - 1,
								})}
							/>
							<span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lane-1" />
						</span>
						<span className="min-w-0 flex-1 truncate text-on-neutral">{c.subject}</span>
						<span className={cn(mono, quiet)}>{c.hash.slice(0, 7)}</span>
						<span className={cn('w-32 truncate', quiet)}>{c.author_name}</span>
						<span className={cn('w-36 text-right', quiet)}>{formatDate(c.timestamp)}</span>
					</Row>
				))}
			</RowList>
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</Pane>
	);
}
