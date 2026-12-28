import { XIcon } from '@phosphor-icons/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from './cn';

/** The slim column along the window's left edge. Its items scroll when they outgrow it; `top` and `bottom` stay put. */
export function Rail({
	label,
	top,
	bottom,
	children,
}: {
	label: string;
	top?: ReactNode;
	bottom?: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="flex min-h-0 w-(--rail-width) flex-1 flex-col items-center gap-1 pb-2">
			{top}
			<nav aria-label={label} className="flex min-h-0 w-full flex-col items-center gap-1 overflow-y-auto py-1">
				{children}
			</nav>
			{bottom}
		</div>
	);
}

/** One square-cornered item of a `Rail`. It shows its name beside it on hover or focus, with a close button on its corner. */
export function RailItem({
	name,
	current,
	onClick,
	onClose,
	children,
}: {
	name: string;
	current: boolean;
	onClick: () => void;
	onClose: () => void;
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
		<div ref={item} className="group relative flex-none">
			<button
				type="button"
				aria-label={name}
				aria-current={current ? 'true' : undefined}
				onClick={onClick}
				onMouseEnter={show}
				onMouseLeave={() => setTip(null)}
				onFocus={show}
				onBlur={() => setTip(null)}
				className={cn(
					'flex size-10 items-center justify-center rounded-tile-ring border-2 focus-visible:outline-on-neutral focus-visible:outline-offset-0',
					{
						'border-primary': current,
						'border-transparent hover:bg-hover active:bg-press': !current,
					},
				)}
			>
				{children}
			</button>
			<button
				type="button"
				aria-label={`Close ${name}`}
				onClick={onClose}
				className="absolute top-0 right-0 flex size-4 items-center justify-center rounded-full bg-neutral-container-high text-on-neutral opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
			>
				<XIcon size={8} weight="bold" aria-hidden="true" />
			</button>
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
