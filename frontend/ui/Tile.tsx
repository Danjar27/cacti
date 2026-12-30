import type { ReactNode } from 'react';
import { cn } from './cn';

/** A row of `Tile`s that is one radio group. */
export function TileGroup({ label, columns, children }: { label: string; columns: number; children: ReactNode }) {
	return (
		<div
			role="radiogroup"
			aria-label={label}
			className="grid gap-1 overflow-hidden rounded-card"
			style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
		>
			{children}
		</div>
	);
}

/** A choice drawn as a card, on a native radio input so arrow keys and screen readers work. */
export function Tile({
	name,
	value,
	checked,
	onChange,
	children,
}: {
	name: string;
	value: string;
	checked: boolean;
	onChange: () => void;
	children: ReactNode;
}) {
	return (
		<label
			className={cn(
				'relative flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-(--radius-item) px-4 py-2 font-semibold after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-primary',
				{
					'bg-selected text-on-neutral hover:bg-primary-container': checked,
					'bg-neutral-container-low text-on-neutral-variant hover:text-on-neutral hover:after:bg-hover': !checked,
				},
			)}
		>
			<input type="radio" className="sr-only" name={name} value={value} checked={checked} onChange={onChange} />
			{children}
		</label>
	);
}
