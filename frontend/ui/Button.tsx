import type { ComponentProps } from 'react';
import { cn } from './cn';

type Props = ComponentProps<'button'> & {
	variant?: 'secondary' | 'primary' | 'danger' | 'quiet';
	size?: 'md' | 'sm';
	/** Square, for a lone icon. Give it an `aria-label`. */
	icon?: boolean;
};

const variants = {
	secondary: 'bg-neutral-container-high text-on-neutral enabled:hover:after:bg-hover enabled:active:after:bg-press',
	primary: 'bg-primary text-on-primary enabled:hover:after:bg-on-primary/12 enabled:active:after:bg-on-primary/24',
	danger: 'bg-neutral-container-high text-error enabled:hover:after:bg-hover enabled:active:after:bg-press',
	quiet:
		'text-on-neutral-variant enabled:hover:text-on-neutral enabled:hover:after:bg-hover enabled:active:after:bg-press',
};

/** The one button: a capsule in four variants and two sizes. `className` is for layout only. */
export default function Button({
	variant = 'secondary',
	size = 'md',
	icon,
	type = 'button',
	className,
	...props
}: Props) {
	return (
		<button
			type={type}
			className={cn(
				'relative inline-flex flex-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit]',
				variants[variant],
				{
					'h-(--row-height) px-4': size === 'md' && !icon,
					'h-6 px-2 text-caption': size === 'sm' && !icon,
					'size-(--row-height)': size === 'md' && !!icon,
					'size-6': size === 'sm' && !!icon,
				},
				className,
			)}
			{...props}
		/>
	);
}
