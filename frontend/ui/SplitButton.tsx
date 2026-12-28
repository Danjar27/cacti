import type { ReactNode } from 'react';

/** Two linked actions in one capsule: the main one, then the button that opens its menu. Give it quiet `Button`s. */
export default function SplitButton({ action, menu }: { action: ReactNode; menu: ReactNode }) {
	return (
		<div className="track flex flex-none items-center gap-[2px] rounded-control bg-neutral-container p-(--track-pad) [&>button]:h-(--control-height)">
			{action}
			{menu}
		</div>
	);
}
