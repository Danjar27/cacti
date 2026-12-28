import { CaretDownIcon, CheckIcon } from '@phosphor-icons/react';
import { useId, useRef } from 'react';
import { cn } from './cn';
import { field } from './styles';

type Props = {
	value: string;
	options: { value: string; label: string }[];
	onChange: (value: string) => void;
	label: string;
	/** Shown in place of the empty option's label while nothing is chosen. */
	placeholder?: string;
	/** Classes for the button; lets the caller color it. */
	className?: string;
};

/** A dropdown in the app's style, on a native popover. The menu opens under the button, aligned to its right edge. */
export default function Select({ value, options, onChange, label, placeholder, className }: Props) {
	const id = useId();
	const menu = useRef<HTMLDivElement>(null);
	const shown = (!value && placeholder) || (options.find((o) => o.value === value)?.label ?? value);
	return (
		<>
			<button
				type="button"
				className={cn(field, 'flex min-w-0 max-w-48 items-center gap-2 text-left', className)}
				aria-label={label}
				popoverTarget={id}
				onClick={(e) => {
					const r = e.currentTarget.getBoundingClientRect();
					const m = menu.current;
					if (m) {
						m.style.top = `${r.bottom + 4}px`;
						m.style.right = `${window.innerWidth - r.right}px`;
					}
				}}
			>
				<span className="min-w-0 flex-1 truncate">{shown}</span>
				<CaretDownIcon className="flex-none text-on-neutral-variant" size={12} aria-hidden="true" />
			</button>
			{/* No display utility here: it would override the popover's hidden state. */}
			<div
				ref={menu}
				id={id}
				popover="auto"
				className="inset-auto m-0 max-h-[60vh] w-64 overflow-auto rounded-lg border border-outline bg-neutral-container-high p-2 text-on-neutral shadow-popover"
			>
				{options.map((o) => (
					<button
						type="button"
						key={o.value}
						className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-on-neutral/10"
						popoverTarget={id}
						popoverTargetAction="hide"
						onClick={() => onChange(o.value)}
					>
						<span className="min-w-0 flex-1 truncate">{o.label}</span>
						{o.value === value && <CheckIcon className="flex-none text-primary" aria-hidden="true" />}
					</button>
				))}
			</div>
		</>
	);
}
