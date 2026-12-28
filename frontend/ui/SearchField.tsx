import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import type { InputHTMLAttributes } from 'react';
import { cn } from './cn';
import { Field } from './Field';

/** The strip that heads a panel. */
export const searchBar = 'flex items-center gap-2 p-2';
export const searchRadius = 'rounded-control';

/** The search box that heads a panel; put it in a `searchBar`. */
export default function SearchField({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
	return (
		<Field icon={<MagnifyingGlassIcon size={14} aria-hidden="true" />} className={cn('flex-1', className)} {...props} />
	);
}
