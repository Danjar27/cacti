import type { ComponentProps } from 'react';
import { cn } from './cn';

type Props = ComponentProps<'button'> & {
	variant?: 'secondary' | 'primary' | 'danger' | 'quiet';
	/** Square, for a lone icon. Give it an `aria-label`. */
	icon?: boolean;
	/** Squarish like a project tile, not a capsule. */
	tile?: boolean;
	/** For a control inside a dense row, such as a shortcut in Settings. */
	small?: boolean;
};

/** The box of a control. Anything shaped like a button takes its size from here. */
export const control = { height: 'h-(--control-height)', pad: 'px-(--control-pad)' };

const variants = {
	secondary:
		'bg-neutral-container-high text-on-neutral enabled:not-aria-expanded:hover:after:bg-hover enabled:active:after:bg-press',
	primary:
		'bg-primary text-on-primary enabled:not-aria-expanded:hover:after:bg-on-primary/12 enabled:active:after:bg-on-primary/24',
	danger:
		'bg-neutral-container-high text-error enabled:not-aria-expanded:hover:after:bg-hover enabled:active:after:bg-press',
	quiet:
		'text-on-neutral-variant aria-expanded:text-on-neutral enabled:hover:text-on-neutral enabled:not-aria-expanded:hover:after:bg-hover enabled:active:after:bg-press',
};

/** The one button: a capsule in four variants. `className` is for layout only. */
export default function Button({
	variant = 'secondary',
	icon,
	tile,
	small,
	type = 'button',
	className,
	...props
}: Props) {
	return (
		<button
			type={type}
			className={cn(
				'relative inline-flex flex-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] aria-expanded:after:bg-press',
				variants[variant],
				{
					[cn(control.height, control.pad)]: !icon && !small,
					'size-(--control-height)': !!icon && !small,
					'h-6 px-2': !icon && !!small,
					'size-6': !!icon && !!small,
					'rounded-tile': tile,
				},
				className,
			)}
			{...props}
		/>
	);
}
