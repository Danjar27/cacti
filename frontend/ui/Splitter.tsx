import { useRef } from 'react';

/** Vertical drag handle that resizes the element before it. */
export default function Splitter({ onResize }: { onResize: (dx: number) => void }) {
	const last = useRef(0);
	return (
		<div
			className="my-4 w-(--pane-gap) flex-none cursor-col-resize rounded-full bg-clip-content px-[2px] hover:bg-outline"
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
