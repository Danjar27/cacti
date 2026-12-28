import { XIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import * as api from '../api';
import type { Commit } from '../bindings/Commit';
import { formatDate } from '../branches/LogTable';
import ContextMenu, { type MenuState } from '../ui/ContextMenu';
import { cn } from '../ui/cn';
import { button, card, empty, mono, panelHead, small } from '../ui/styles';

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
		<section className={cn(card, 'mx-2 mt-2 flex h-72 flex-none flex-col bg-neutral-container')}>
			<div className={panelHead}>
				<span className="text-on-neutral">History</span>
				<span className={cn(mono, 'min-w-0 truncate text-on-neutral-variant')}>{path}</span>
				<span className={cn(small, 'text-on-neutral-variant')}>
					{commits ? `${commits.length} commits` : 'Loading…'}
				</span>
				<div className="flex-1" />
				<button type="button" className={button.icon} onClick={onClose} aria-label="Close history">
					<XIcon size={16} aria-hidden="true" />
				</button>
			</div>
			<div className="min-h-0 flex-1 overflow-auto px-2 pb-2">
				{commits?.length === 0 && <div className={empty}>No commits touch this path.</div>}
				{commits?.map((c, i) => (
					<button
						type="button"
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
						className={cn('flex h-8 w-full items-center gap-4 whitespace-nowrap rounded-sm px-2 text-left', {
							'bg-on-neutral/10': picked === c.hash,
							'hover:bg-on-neutral/5': picked !== c.hash,
						})}
					>
						<span className="relative -my-1 h-9 w-3 flex-none" aria-hidden="true">
							<span
								className={cn('absolute left-1/2 w-px -translate-x-1/2 bg-outline', {
									'top-1/2': i === 0,
									'top-0': i > 0,
									'bottom-1/2': i === commits.length - 1,
									'bottom-0': i < commits.length - 1,
								})}
							/>
							<span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lane-1" />
						</span>
						<span className="min-w-0 flex-1 truncate text-on-neutral">{c.subject}</span>
						<span className={cn(mono, 'text-on-neutral-variant')}>{c.hash.slice(0, 7)}</span>
						<span className="w-32 truncate text-on-neutral-variant">{c.author_name}</span>
						<span className="w-36 text-right text-on-neutral-variant">{formatDate(c.timestamp)}</span>
					</button>
				))}
			</div>
			<ContextMenu menu={menu} onClose={() => setMenu(null)} />
		</section>
	);
}
