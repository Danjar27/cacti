import type { ComponentProps } from 'react';
import { cn } from './cn';

/** An on/off switch. It is a native checkbox, so labels, keyboard and forms work as usual. */
export default function Switch({ className, ...props }: Omit<ComponentProps<'input'>, 'type' | 'size'>) {
	return (
		<input
			type="checkbox"
			className={cn(
				"relative h-5 w-[34px] flex-none cursor-pointer appearance-none rounded-control bg-neutral-container-low inset-ring-[1.5px] inset-ring-on-neutral-variant transition-colors before:absolute before:inset-y-1 before:left-1 before:w-3 before:rounded-full before:bg-on-neutral-variant before:transition-transform before:content-[''] checked:bg-primary checked:inset-ring-0 checked:before:translate-x-3.5 checked:before:bg-on-primary",
				className,
			)}
			{...props}
		/>
	);
}
