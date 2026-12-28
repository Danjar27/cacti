import type { ComponentProps, ReactNode } from 'react';
import { control } from './Button';
import { cn } from './cn';

type FieldProps = ComponentProps<'input'> & {
	/** Drawn before the text. */
	icon?: ReactNode;
	invalid?: boolean;
};

/** A one-line text field, a capsule. `className` is for layout only and applies to the capsule; the rest goes to the input. */
export function Field({ icon, invalid, className, ...props }: FieldProps) {
	return (
		<label
			className={cn(
				'flex min-w-0 items-center gap-2 rounded-control bg-neutral-container-low text-on-neutral-variant focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary',
				control.height,
				control.pad,
				{ 'outline-2 outline-offset-2 outline-error focus-within:outline-error': invalid },
				className,
			)}
		>
			{icon}
			<input
				className="min-w-0 flex-1 bg-transparent text-on-neutral outline-none"
				aria-invalid={invalid || undefined}
				{...props}
			/>
		</label>
	);
}

/** A multi-line field in the code typeface. */
export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
	return (
		<textarea
			className={cn(
				'block w-full resize-none rounded-card bg-neutral-container-low px-4 py-2 font-mono text-code text-on-neutral',
				className,
			)}
			{...props}
		/>
	);
}
