import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The type and radius roles of theme.css; unknown text sizes would be read as colors and dropped by a following text color.
const twMerge = extendTailwindMerge({
	extend: {
		theme: {
			text: ['caption', 'code', 'body', 'title', 'heading', 'display'],
			radius: ['control', 'row', 'tag', 'panel', 'popover', 'card', 'tile'],
		},
	},
});

/** Joins class names; later Tailwind utilities override earlier ones. */
export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}
