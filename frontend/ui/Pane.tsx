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

/** A group of related items sunk into a panel, divided by hairlines. */
export function Card({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn(
				'divide-y divide-outline-variant overflow-hidden rounded-card bg-neutral-container-low text-on-neutral',
				className,
			)}
			{...props}
		/>
	);
}
