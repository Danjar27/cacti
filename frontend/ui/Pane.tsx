import type { ComponentProps } from 'react';
import { cn } from './cn';

/** A panel: a tone lifted off the window, with no outline. */
export function Pane({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-panel bg-neutral-container text-on-neutral',
				className,
			)}
			{...props}
		/>
	);
}

/** The strip along a panel's top for its controls. */
export function PaneBar({ className, ...props }: ComponentProps<'div'>) {
	return <div className={cn('flex min-h-12 flex-none items-center gap-2 p-2', className)} {...props} />;
}

/** A stack of related items sunk into a panel: each child is its own block, and only the stack's outer corners are
 *  fully round. */
export function Card({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'flex flex-col gap-1 overflow-hidden rounded-card text-on-neutral *:rounded-(--radius-item) *:bg-neutral-container-low',
				className,
			)}
			{...props}
		/>
	);
}
