import type { MouseEventHandler, ReactNode } from 'react';
import Caret from './Caret';

/** The heading of a list section, with an optional count and actions. Give it `open` and `onToggle` to make it collapsible. */
export function SectionHeader({
	count,
	actions,
	open,
	onToggle,
	children,
}: {
	count?: number;
	actions?: ReactNode;
	open?: boolean;
	onToggle?: MouseEventHandler<HTMLButtonElement>;
	children: ReactNode;
}) {
	return (
		<div className="flex h-(--row-height) flex-none items-center gap-2 px-4 font-semibold text-on-neutral-variant">
			{onToggle ? (
				<button type="button" aria-expanded={open} onClick={onToggle} className="flex min-w-0 items-center gap-2">
					<Caret open={!!open} />
					<span className="truncate">{children}</span>
				</button>
			) : (
				<span className="truncate">{children}</span>
			)}
			{count !== undefined && <span className="text-caption font-medium">{count}</span>}
			{actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
		</div>
	);
}
