import { type ReactNode, useEffect, useRef } from 'react';
import { cn } from './cn';

/** A dialog over a scrim. A press on the scrim or Escape closes it. `className` sets its size. With the 8px its
 *  content adds, everything sits 24px in from every edge. */
export default function Modal({
	onClose,
	onKeyDown,
	label,
	className,
	children,
}: {
	onClose: () => void;
	label: string;
	/** Keys pressed anywhere in the dialog, Escape aside. */
	onKeyDown?: (e: React.KeyboardEvent) => void;
	className?: string;
	children: ReactNode;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		if (!dialog.current?.contains(document.activeElement)) {
			dialog.current?.focus({ preventScroll: true });
		}
	}, []);
	return (
		<div className="fixed inset-0 z-40 flex items-center justify-center bg-scrim" data-overlay onMouseDown={onClose}>
			<dialog
				open
				ref={dialog}
				aria-modal="true"
				aria-label={label}
				tabIndex={-1}
				className={cn(
					'relative flex max-w-[92vw] flex-col overflow-hidden rounded-popover bg-neutral-container p-4 text-on-neutral shadow-popover outline-none',
					className,
				)}
				onMouseDown={(e) => e.stopPropagation()}
				onKeyDown={(e) => {
					if (e.key === 'Escape') {
						e.stopPropagation();
						onClose();
					} else {
						onKeyDown?.(e);
					}
				}}
			>
				{children}
			</dialog>
		</div>
	);
}
