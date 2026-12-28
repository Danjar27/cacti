import { type ReactNode, useEffect, useRef } from 'react';
import { cn } from './cn';

/** A dialog over a scrim. A press on the scrim or Escape closes it. `className` sets its size. */
export default function Modal({
	onClose,
	label,
	className,
	children,
}: {
	onClose: () => void;
	label: string;
	className?: string;
	children: ReactNode;
}) {
	const dialog = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!dialog.current?.contains(document.activeElement)) {
			dialog.current?.focus({ preventScroll: true });
		}
	}, []);
	return (
		<div className="fixed inset-0 z-40 flex items-center justify-center bg-scrim" data-overlay onMouseDown={onClose}>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: stops presses and Escape reaching the scrim */}
			<div
				ref={dialog}
				role="dialog"
				aria-modal="true"
				aria-label={label}
				tabIndex={-1}
				className={cn(
					'flex max-w-[92vw] flex-col overflow-hidden rounded-popover bg-neutral-container text-on-neutral shadow-popover outline-none',
					className,
				)}
				onMouseDown={(e) => e.stopPropagation()}
				onKeyDown={(e) => {
					if (e.key === 'Escape') {
						e.stopPropagation();
						onClose();
					}
				}}
			>
				{children}
			</div>
		</div>
	);
}
