import { useRef, useState } from 'react';
import type { Sel } from './ChangesTab';

/** Drag a file row onto a changelist to move it there. `over` names the list being hovered. */
export function useChangelistDrag(onDrop: (sel: Sel, list: string) => void) {
	const dragged = useRef<Sel | null>(null);
	const [over, setOver] = useState<string | null>(null);
	return {
		over,
		source: (sel: Sel) => ({
			draggable: true,
			onDragStart: (e: React.DragEvent) => {
				dragged.current = sel;
				e.dataTransfer.effectAllowed = 'move';
				e.dataTransfer.setData('text/plain', sel.file.path);
			},
			onDragEnd: () => {
				dragged.current = null;
				setOver(null);
			},
		}),
		target: (list: string) => ({
			onDragOver: (e: React.DragEvent) => {
				if (dragged.current) {
					e.preventDefault();
					setOver(list);
				}
			},
			onDragLeave: (e: React.DragEvent) => {
				if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
					setOver(null);
				}
			},
			onDrop: (e: React.DragEvent) => {
				e.preventDefault();
				const sel = dragged.current;
				dragged.current = null;
				setOver(null);
				if (sel) {
					onDrop(sel, list);
				}
			},
		}),
	};
}
