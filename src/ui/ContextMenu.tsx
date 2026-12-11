import { type ReactNode, useEffect } from 'react';

export type MenuItem = { label: string; onClick: () => void; disabled?: boolean } | 'sep';
/** `header` sits above the items; a click in it closes the menu like any other click. */
export type MenuState = { x: number; y: number; items: MenuItem[]; header?: ReactNode } | null;

export default function ContextMenu({ menu, onClose }: { menu: MenuState; onClose: () => void }) {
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
	const top = Math.min(menu.y, window.innerHeight - menu.items.length * 30 - (menu.header ? 48 : 0) - 16);
	return (
		<div
			className="fixed z-50 min-w-55 rounded-xl border border-border-strong bg-control p-1.5 shadow-popover"
			style={{ left: Math.min(menu.x, window.innerWidth - 240), top: Math.max(4, top) }}
		>
			{menu.header}
			{menu.items.map((it, i) =>
				it === 'sep' ? (
					<hr key={i} className="mx-2 my-1 border-border-strong" />
				) : (
					<button
						type="button"
						key={i}
						className="block h-7.5 w-full rounded-sm px-2.5 text-left enabled:hover:bg-active enabled:hover:text-fg-strong"
						disabled={it.disabled}
						onClick={() => {
							onClose();
							it.onClick();
						}}
					>
						{it.label}
					</button>
				),
			)}
		</div>
	);
}
