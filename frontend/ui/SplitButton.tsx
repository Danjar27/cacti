import type { ReactNode } from 'react';

/** Two linked actions in one capsule: the main one, then the button that opens its menu. Give it quiet `Button`s. */
export default function SplitButton({ action, menu }: { action: ReactNode; menu: ReactNode }) {
	return (
		<div className="flex h-(--row-height) flex-none items-center gap-[2px] rounded-control bg-neutral-container p-[2px] [&>button]:h-[28px]">
			{action}
			<span className="h-4 w-px flex-none bg-outline" />
			{menu}
		</div>
	);
}
