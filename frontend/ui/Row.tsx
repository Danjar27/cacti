import type { ComponentProps } from 'react';
import { cn } from './cn';

/** Put this on a row's secondary text: it follows the row's selected state. */
export const quiet = 'row-quiet text-on-neutral-variant';

/** A scrolling column of rows, with the gap rows keep from one another. */
export function RowList({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={cn('flex min-h-0 flex-1 flex-col gap-(--row-gap) overflow-x-hidden overflow-y-auto p-2', className)}
			{...props}
		/>
	);
}

type RowProps = Omit<ComponentProps<'button'>, 'ref'> & {
	as?: 'button' | 'div';
	selected?: boolean;
	/** Picked, but nothing is shown for it yet: a neutral fill that joins its neighbors like `selected`, which wins. */
	marked?: boolean;
	/** Two lines, with a card-like corner. */
	tall?: boolean;
	/** Nesting level: the whole row, highlight included, is indented 16px each. */
	depth?: number;
	ref?: React.Ref<HTMLElement>;
};

/** A list row, a capsule; adjacent selected rows join into one block (theme.css). A button unless `as="div"`. */
export function Row({
	as: Tag = 'button',
	selected,
	marked,
	tall,
	depth = 0,
	className,
	style,
	role,
	...props
}: RowProps) {
	return (
		<Tag
			{...(Tag === 'button' && { type: 'button' as const })}
			role={role}
			data-list-row
			data-selected={selected || marked ? 'true' : undefined}
			aria-selected={role === 'option' ? !!selected : undefined}
			style={{ marginLeft: depth * 16, width: `calc(100% - ${depth * 16}px)`, ...style }}
			className={cn(
				'flex min-h-(--row-height) flex-none items-center gap-2 whitespace-nowrap px-4 text-left focus-visible:-outline-offset-2',
				{
					// Half the height, not `rounded-row`: 9999px would flatten the small corners of a joined row.
					'rounded-[calc(var(--row-height)/2)]': !tall,
					'flex-col items-stretch gap-0 rounded-[14px] py-[6px]': tall,
					'bg-selected hover:bg-primary-container data-held:bg-primary-container [&_.row-quiet]:text-on-primary-container':
						selected,
					'bg-press': marked && !selected,
					'hover:bg-hover active:bg-press data-held:bg-hover': !selected && !marked,
				},
				className,
			)}
			{...(props as object)}
		/>
	);
}
