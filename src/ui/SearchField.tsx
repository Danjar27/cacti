import type { InputHTMLAttributes } from 'react';
import { cn } from './cn';
import { field } from './styles';

/** The strip that heads a panel card. Its padding and the field's radius are set together so the field is concentric with the card. */
export const searchBar = 'flex items-center gap-1.5 p-1.5';
/** Outer radius = inner radius + padding, so the field's radius is the card's (xl) less the strip's padding. */
export const searchRadius = 'rounded-[calc(var(--radius-xl)-0.375rem)]';

/** The search box that heads a panel; put it in a `searchBar` inside a `card`. */
export default function SearchField({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
	return <input className={cn(field, 'flex-1 px-3', searchRadius, className)} {...props} />;
}
