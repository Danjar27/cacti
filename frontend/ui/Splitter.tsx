import { useRef } from 'react';
import { cn } from './cn';

/** Drag handle that resizes its neighbor: sideways between columns, or up and down with `horizontal`. */
export default function Splitter({
	horizontal,
	onResize,
}: {
	horizontal?: boolean;
	onResize: (delta: number) => void;
}) {
	const last = useRef(0);
	const at = (e: React.PointerEvent) => (horizontal ? e.clientY : e.clientX);
	return (
		<div
			className={cn('flex-none rounded-full bg-clip-content hover:bg-outline', {
				'my-4 w-(--pane-gap) cursor-col-resize px-[2px]': !horizontal,
				'mx-4 h-(--pane-gap) cursor-row-resize py-[2px]': horizontal,
			})}
			onPointerDown={(e) => {
				last.current = at(e);
				(e.target as HTMLElement).setPointerCapture(e.pointerId);
			}}
			onPointerMove={(e) => {
				if (!(e.target as HTMLElement).hasPointerCapture(e.pointerId)) {
					return;
				}
				onResize(at(e) - last.current);
				last.current = at(e);
			}}
		/>
	);
}
