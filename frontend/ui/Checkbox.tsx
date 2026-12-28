import { CheckIcon, MinusIcon } from '@phosphor-icons/react';
import { cn } from './cn';

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> & {
	/** Some, not all, of a group is on: shown as a dash. */
	indeterminate?: boolean;
};

const mark = 'pointer-events-none absolute inset-0 m-auto text-on-primary opacity-0';

/** A checkbox drawn in the app's style. It is still a native input, so labels, keyboard and forms work as usual. */
export default function Checkbox({ className, indeterminate, ...props }: Props) {
	return (
		<span className={cn('relative inline-flex size-4 flex-none', className)}>
			<input
				type="checkbox"
				ref={(el) => {
					if (el) {
						el.indeterminate = !!indeterminate;
					}
				}}
				className="peer size-4 cursor-pointer appearance-none rounded-sm border border-outline bg-neutral-container-high outline-none transition-colors checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary hover:border-on-neutral-variant checked:hover:border-primary focus-visible:border-primary"
				{...props}
			/>
			<CheckIcon
				className={cn(mark, 'peer-checked:opacity-100 peer-indeterminate:opacity-0')}
				size={11}
				weight="bold"
				aria-hidden="true"
			/>
			<MinusIcon className={cn(mark, 'peer-indeterminate:opacity-100')} size={11} weight="bold" aria-hidden="true" />
		</span>
	);
}
