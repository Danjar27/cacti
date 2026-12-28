import { CheckIcon } from '@phosphor-icons/react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

/** A floating panel on a native popover: open it with `popoverTarget` or `showPopover()`. Rows inside sit 4px apart. */
export function Popover({ className, onToggle, ...props }: ComponentProps<'div'>) {
	return (
		// No display utility without `popover-open`: it would override the popover's hidden state.
		<div
			popover="auto"
			className={cn(
				'inset-auto m-0 flex-col gap-1 rounded-popover bg-neutral-container-high p-[6px] text-on-neutral shadow-popover [&:popover-open]:flex',
				className,
			)}
			// Marks the button that opened it, so it can look pressed while the menu is up.
			onToggle={(e) => {
				const openers = `[popovertarget="${e.currentTarget.id}"]:not([popovertargetaction="hide"])`;
				for (const button of document.querySelectorAll(openers)) {
					button.setAttribute('aria-expanded', String(e.newState === 'open'));
				}
				onToggle?.(e);
			}}
			{...props}
		/>
	);
}

/** One row of a `Popover`. */
export function MenuItem({
	icon,
	danger,
	trailing,
	checked,
	className,
	children,
	type = 'button',
	...props
}: ComponentProps<'button'> & {
	icon?: ReactNode;
	danger?: boolean;
	trailing?: ReactNode;
	/** Shows a check after the label. */
	checked?: boolean;
}) {
	return (
		<button
			type={type}
			className={cn(
				'flex h-(--row-height) w-full flex-none items-center gap-2 whitespace-nowrap rounded-[14px] px-4 text-left enabled:hover:bg-hover enabled:active:bg-press',
				{ 'text-error': danger },
				className,
			)}
			{...props}
		>
			{icon}
			<span className="min-w-0 flex-1 truncate">{children}</span>
			{trailing}
			{checked && <CheckIcon className="flex-none text-primary" aria-hidden="true" />}
		</button>
	);
}

/** A hairline between groups of menu items. */
export function MenuSeparator() {
	return <hr className="mx-2 my-1 h-px flex-none border-0 bg-outline" />;
}
