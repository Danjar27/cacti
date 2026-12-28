import type { ReactNode } from 'react';
import Track from './Track';

/** Two linked actions side by side: the main one, then the button that opens its menu. Give it quiet `Button`s. */
export default function SplitButton({ action, menu }: { action: ReactNode; menu: ReactNode }) {
	return (
		<Track>
			{action}
			{menu}
		</Track>
	);
}
