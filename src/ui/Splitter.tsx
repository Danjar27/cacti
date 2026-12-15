import { useRef } from 'react';

/** Vertical drag handle that resizes the element before it. */
export default function Splitter({ onResize }: { onResize: (dx: number) => void }) {
	const last = useRef(0);
	return (
		<div
			className="mx-0.5 my-3 w-1 flex-none cursor-col-resize rounded-full hover:bg-border-strong"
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
