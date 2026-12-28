import { XIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { cn } from '../ui/cn';
import FileIcon from '../ui/FileIcon';

export type FileTab = { path: string; pinned: boolean };

/** Open tabs: `open` activates a file's tab, else replaces the preview tab or adds one; `drop` returns the path to show next. */
export function useFileTabs() {
	const [tabs, setTabs] = useState<FileTab[]>([]);
	const pin = (path: string) => setTabs((ts) => ts.map((t) => (t.path === path ? { ...t, pinned: true } : t)));
	const open = (path: string, pinned: boolean) =>
		setTabs((ts) => {
			if (ts.some((t) => t.path === path)) {
				return pinned ? ts.map((t) => (t.path === path ? { ...t, pinned } : t)) : ts;
			}
			const preview = ts.findIndex((t) => !t.pinned);
			const next = { path, pinned };
			return preview < 0 ? [...ts, next] : ts.map((t, i) => (i === preview ? next : t));
		});
	const drop = (path: string) => {
		const i = tabs.findIndex((t) => t.path === path);
		const rest = tabs.filter((t) => t.path !== path);
		setTabs(rest);
		return rest[Math.min(i, rest.length - 1)]?.path ?? null;
	};
	return { tabs, pin, open, drop };
}

/** Open files as flat pills. An italic tab is the preview a single click replaces. */
export default function FileTabs({
	tabs,
	active,
	onSelect,
	onPin,
	onClose,
}: {
	tabs: FileTab[];
	active: string | null;
	onSelect: (path: string) => void;
	onPin: (path: string) => void;
	onClose: (path: string) => void;
}) {
	return (
		<div className="flex shrink-0 gap-1 overflow-x-auto border-outline-variant border-b px-2 py-2">
			{tabs.map((t) => (
				<div
					key={t.path}
					className={cn('group flex max-w-48 shrink-0 items-center gap-2 rounded-md py-1 pr-1 pl-2 text-body', {
						'bg-on-neutral/10 text-on-neutral': active === t.path,
						'text-on-neutral-variant hover:bg-on-neutral/5': active !== t.path,
					})}
				>
					<button
						type="button"
						className={cn('flex min-w-0 items-center gap-2', { italic: !t.pinned })}
						onClick={() => onSelect(t.path)}
						onDoubleClick={() => onPin(t.path)}
						title={t.path}
					>
						<FileIcon path={t.path} />
						<span className="truncate">{t.path.slice(t.path.lastIndexOf('/') + 1)}</span>
					</button>
					<button
						type="button"
						className={cn('grid size-4 place-items-center rounded-full hover:bg-on-neutral/5 group-hover:opacity-100', {
							'opacity-100': active === t.path,
							'opacity-0': active !== t.path,
						})}
						onClick={() => onClose(t.path)}
						aria-label={`Close ${t.path}`}
					>
						<XIcon size={10} aria-hidden="true" />
					</button>
				</div>
			))}
		</div>
	);
}
