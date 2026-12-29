import { useState } from 'react';
import { cn } from '../ui/cn';
import FileIcon from '../ui/FileIcon';
import { Nav, NavItem } from '../ui/Nav';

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
		<div className="flex shrink-0 overflow-x-auto p-2">
			<Nav label="Open files" bare tabs>
				{tabs.map((t) => (
					<NavItem
						key={t.path}
						current={active === t.path}
						icon={<FileIcon path={t.path} />}
						className={cn('max-w-48', { italic: !t.pinned })}
						onClick={() => onSelect(t.path)}
						onDoubleClick={() => onPin(t.path)}
						onClose={() => onClose(t.path)}
						closeLabel={`Close ${t.path}`}
						title={t.path}
					>
						{t.path.slice(t.path.lastIndexOf('/') + 1)}
					</NavItem>
				))}
			</Nav>
		</div>
	);
}
