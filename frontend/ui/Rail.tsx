import { XIcon } from '@phosphor-icons/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from './cn';
import { startSort } from './sortable';

/** The slim column along the window's left edge. Its items scroll when they outgrow it; `top` and `bottom` stay put. */
export function Rail({
	label,
	top,
	bottom,
	onMove,
	children,
}: {
	label: string;
	top?: ReactNode;
	bottom?: ReactNode;
	/** Lets items and groups with a `sortId` be dragged into a new order; gets the two ids. */
	onMove?: (from: string, to: string) => void;
	children: ReactNode;
}) {
	return (
		<div className="flex min-h-0 w-(--rail-width) flex-1 flex-col items-center gap-1 pb-2 pl-(--pane-gap)">
			{top}
			<nav
				aria-label={label}
				onPointerDown={onMove && ((e) => startSort(e, onMove))}
				className="flex min-h-0 w-full flex-col items-center gap-1 overflow-y-auto py-1"
			>
				{children}
			</nav>
			{bottom}
		</div>
	);
}

/** Items of a `Rail` that belong together: a project and its worktrees share one tinted column. */
export function RailGroup({ label, sortId, children }: { label: string; sortId?: string; children: ReactNode }) {
	return (
		<fieldset
			aria-label={label}
			data-sort={sortId}
			className="rail-group relative flex flex-none flex-col items-center rounded-tile-ring bg-neutral-container-high p-1"
		>
			{children}
		</fieldset>
	);
}

/** One square-cornered item of a `Rail`. It shows its name beside it on hover or focus, with a close button on its corner. */
export function RailItem({
	name,
	current,
	onClick,
	onClose,
	sortId,
	children,
}: {
	name: string;
	current: boolean;
	onClick: () => void;
	/** Leave out for an item that isn't open, which has nothing to close. */
	onClose?: () => void;
	sortId?: string;
	/** A 32px picture. */
	children: ReactNode;
}) {
	// Fixed to the window, since the scrolling rail would clip it.
	const [tip, setTip] = useState<{ left: number; top: number } | null>(null);
	const item = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (current) {
			item.current?.scrollIntoView({ block: 'nearest' });
		}
	}, [current]);
	const show = (e: React.SyntheticEvent<HTMLElement>) => {
		const r = e.currentTarget.getBoundingClientRect();
		setTip({ left: r.right + 8, top: r.top + r.height / 2 });
	};
	return (
		<div ref={item} data-sort={sortId} className="group relative flex-none">
			<button
				type="button"
				aria-label={name}
				aria-current={current ? 'true' : undefined}
				onClick={onClick}
				onMouseEnter={show}
				onMouseLeave={() => setTip(null)}
				onFocus={show}
				onBlur={() => setTip(null)}
				onPointerDown={() => setTip(null)}
				className={cn(
					'flex size-10 items-center justify-center rounded-tile-ring border-2 focus-visible:outline-on-neutral focus-visible:outline-offset-0',
					{
						// The rail's own color, so the gap inside the ring reads the same within a group.
						'border-primary bg-neutral': current,
						'border-transparent hover:bg-hover active:bg-press': !current,
					},
				)}
			>
				{children}
			</button>
			{onClose && (
				<button
					type="button"
					aria-label={`Close ${name}`}
					onClick={onClose}
					className="absolute top-0 right-0 flex size-4 items-center justify-center rounded-full bg-neutral-container-high text-on-neutral opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
				>
					<XIcon size={8} weight="bold" aria-hidden="true" />
				</button>
			)}
			{tip && (
				<span
					aria-hidden="true"
					style={tip}
					className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-control bg-neutral-container-high px-[12px] py-1 text-body text-on-neutral shadow-popover"
				>
					{name}
				</span>
			)}
		</div>
	);
}
