import { useRef } from 'react';

/** Vertical drag handle that resizes the element before it. */
export default function Splitter({ onResize }: { onResize: (dx: number) => void }) {
	const last = useRef(0);
	return (
		<div
			className="z-[2] -mx-0.5 w-1.25 flex-none cursor-col-resize hover:bg-accent/33"
			onPointerDown={(e) => {
				last.current = e.clientX;
				(e.target as HTMLElement).setPointerCapture(e.pointerId);
			}}
			onPointerMove={(e) => {
				if (!(e.target as HTMLElement).hasPointerCapture(e.pointerId)) {
					return;
				}
				onResize(e.clientX - last.current);
				last.current = e.clientX;
			}}
		/>
	);
}
