import { CaretDownIcon } from '@phosphor-icons/react';
import { useId, useRef } from 'react';
import Button from './Button';
import { cn } from './cn';
import { MenuItem, Popover } from './Popover';

type Props = {
	value: string;
	options: { value: string; label: string }[];
	onChange: (value: string) => void;
	label: string;
	/** Shown, muted, in place of the empty option's label while nothing is chosen. */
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
			<Button
				className={cn(
					'min-w-0 max-w-48 justify-start',
					{ 'text-on-neutral-variant': !value && placeholder },
					className,
				)}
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
				<span className="min-w-0 flex-1 truncate text-left">{shown}</span>
				<CaretDownIcon className="flex-none text-on-neutral-variant" size={12} aria-hidden="true" />
			</Button>
			<Popover ref={menu} id={id} className="max-h-[60vh] w-64 overflow-auto">
				{options.map((o) => (
					<MenuItem
						key={o.value}
						checked={o.value === value}
						popoverTarget={id}
						popoverTargetAction="hide"
						onClick={() => onChange(o.value)}
					>
						{o.label}
					</MenuItem>
				))}
			</Popover>
		</>
	);
}
