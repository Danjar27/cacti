import { type ReactNode, useEffect, useRef } from 'react';

export type MenuItem = { label: string; onClick: () => void; disabled?: boolean; icon?: ReactNode } | 'sep';
export type MenuState = { x: number; y: number; items: MenuItem[] } | null;

/** A menu at the pointer. It closes on a click, on Escape or when the window loses focus. */
export default function ContextMenu({
	menu,
	onClose,
	focusFirst,
}: {
	menu: MenuState;
	onClose: () => void;
	focusFirst?: boolean;
}) {
	const container = useRef<HTMLDivElement>(null);
	const visible = !!menu;
	useEffect(() => {
		if (visible && focusFirst) {
			container.current?.querySelector('button')?.focus({ preventScroll: true });
		}
	}, [visible, focusFirst]);
	useEffect(() => {
		if (!menu) {
			return;
		}
		const close = () => onClose();
		const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
		window.addEventListener('click', close);
		window.addEventListener('blur', close);
		window.addEventListener('keydown', esc);
		return () => {
			window.removeEventListener('click', close);
			window.removeEventListener('blur', close);
			window.removeEventListener('keydown', esc);
		};
	}, [menu, onClose]);
	if (!menu) {
		return null;
	}
	const top = Math.min(menu.y, window.innerHeight - menu.items.length * 30 - 16);
	return (
		<div
			ref={container}
			className="fixed z-50 min-w-55 rounded-lg border border-outline bg-neutral-container-high p-2 shadow-popover"
			style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.max(4, top) }}
		>
			{menu.items.map((it, i) =>
				it === 'sep' ? (
					<hr key={i} className="mx-2 my-1 border-outline" />
				) : (
					<button
						type="button"
						key={i}
						className="flex h-7.5 w-full items-center gap-2 rounded-sm px-2 text-left enabled:hover:bg-on-neutral/10 enabled:hover:text-on-neutral"
						disabled={it.disabled}
						onClick={() => {
							onClose();
							it.onClick();
						}}
					>
						{it.icon}
						{it.label}
					</button>
				),
			)}
		</div>
	);
}
